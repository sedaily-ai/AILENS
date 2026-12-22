'use client';

import { josa } from '@/shared/lib/content/josa';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SITUATIONS } from '@ailens/domain';
import { OPEN_CAST, castOf } from '../lib/cast';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { authFetch, NotSignedInError } from '@/shared/lib/auth/authFetch';
import type { ChatStory, EditorTopics } from '../types';
import { scriptOf, portraitOf, personaOf } from '../lib/editorScript';
import { EditorPortrait } from '@/entities/editor';
import { rememberReturnTo } from '@/shared/lib/auth/returnTo';
import { convoKey, loadConvos, loadSavedStories, readList, recentHistory, type Convo, type Msg } from '../lib/localHistory';
import { editorName, designs } from '../lib/editorTheme';
import { Greeting } from './Greeting';
import { QuestionForm } from './QuestionForm';
import { ConversationList } from './ConversationList';
import { DRAFTS_KEY, loadDrafts, updateDraft, QUESTION_LIMIT, type Drafts } from '../lib/threads';
import { StoryPerspectives } from './StoryPerspectives';
import { perspectivesOf } from '../lib/storyPerspectives';
import { TalkHome } from './TalkHome';
import { CHARACTER_CHAT_CSS } from './characterChatCss';

// 캐릭터 챗 목적지 — 허브(오늘의 사안·에디터) → 사안 소개(캐스트) → 대화방. 구조는 캐릭터 챗 서비스의 일반적인 흐름을 따르되
// 대화의 재료는 오늘 지면이고 답은 기사 근거로만 한다. 말투 서버 지원 전 1단계라 질문 뒤에 에디터 시점 지시를 붙여 기존 챗으로 보낸다.
type View = { v: 'hub' } | { v: 'char'; editor: string } | { v: 'story'; id: string } | { v: 'room'; id: string; editor: string; opening?: string; via?: 'story' | 'char'; q?: number; ask?: string };
type Ev = NonNullable<Msg['evidence']>[number];

// 화면 상태를 주소의 쿼리(?v=char&e=…)에 담아 브라우저 뒤로·앞으로 가기가 화면 단위로 동작하게 한다.
// window.history.pushState 는 Next 가 useSearchParams 와 동기화해 주므로 서버 재요청 없이 화면만 바뀐다.
const viewToQuery = (v: View): string => {
  const q = new URLSearchParams();
  if (v.v === 'hub') return '';
  q.set('v', v.v);
  if (v.v === 'char') q.set('e', v.editor);
  if (v.v === 'story') q.set('s', v.id);
  if (v.v === 'room') { q.set('s', v.id); q.set('e', v.editor); if (v.via) q.set('via', v.via); if (v.opening) q.set('o', '1'); if (v.q !== undefined) q.set('q', String(v.q)); if (v.ask) q.set('t', v.ask); }
  return `?${q.toString()}`;
};
const edOf = castOf;
function displayName(id: string) {
  const editor = edOf(id);
  return editor ? editorName(editor) : '에디터';
}
const SAVED = 'cc-saved';
const CONVOS = 'cc-convos';
const LIKES = 'cc-likes';
/** 서버가 집계한 에디터별 수치(좋아요·대화 수). 집계 API가 붙기 전에는 비어 있고, 값이 0이면 화면에 표시하지 않는다(지어낸 숫자를 보이지 않는다). */
export type EditorStats = Record<string, { likes?: number; chats?: number }>;
/** 숫자가 너무 작으면 오히려 썰렁해 보이므로 이 값 이상일 때만 보여 준다. */
const MIN_SHOW = 10;
const compact = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}천` : String(n));
const NAV_ITEMS = [
  ['home', '둘러보기', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  ['chats', '내 대화', 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'],
  ['saved', '저장', 'M6 3h12v18l-6-4-6 4z'],
] as const;

async function ask(story: ChatStory, editorId: string, situation: string | null, q: string, hist: Msg[]): Promise<Msg> {
  const ed = edOf(editorId);
  const sc = scriptOf(editorId);
  try {
    const res = await authFetch(`${CMS_API_URL}/api/v2/lens-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `${q} (사안: ${story.headline}. ${ed?.nickname ?? '에디터'} 말투로, ${sc.focus}${situation ? `, 독자는 "${situation}"` : ''} 답해 주세요)`,
        history: recentHistory(hist).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
        // 이 방의 사안 — 서버가 그 원문을 근거 1순위로 고정하고 출처 카드도 맨 앞에 둔다(검색이 무관 기사를 끌어오지 않게).
        story_id: story.id,
        story_title: story.headline,
      }),
    });
    if (res.status === 401) return { role: 'editor', text: '로그인이 풀렸어요. 다시 로그인하시면 이어서 답해 드려요.', failure: 'login' };
    if (res.status === 429) return { role: 'editor', failure: 'retry', text: '지금 요청이 몰려 있어요. 잠시 뒤 다시 물어봐 주세요.' };
    if (!res.ok) return { role: 'editor', failure: 'retry', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    const d = (await res.json()) as { text?: string; evidence?: Ev[]; notice?: string };
    if (typeof d.text !== 'string') return { role: 'editor', failure: 'retry', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    return { role: 'editor', text: d.text, evidence: d.evidence, notice: d.notice };
  } catch (e) {
    const login = e instanceof NotSignedInError;
    return { role: 'editor', text: login ? '로그인하시면 에디터와 대화할 수 있어요.' : '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.', failure: login ? 'login' : 'retry' };
  }
}

function Face({ id, size }: { id: string; size: number }) {
  const e = edOf(id);
  if (!e) return null;
  return <EditorPortrait editorId={id} size={size} src={portraitOf(id) ?? e.image} className="cc-face" style={{ width: size, height: size, background: e.tone.bg }} />;
}

export function CharacterChatApp({ stories, topics, stats = {} }: { stories: ChatStory[]; topics: EditorTopics; stats?: EditorStats }) {
  const sp = useSearchParams();
  const [saved, setSaved] = useState<string[]>([]);
  const [likes, setLikes] = useState<string[]>([]);
  const [archive, setArchive] = useState<ChatStory[]>([]);
  const [convos, setConvos] = useState<Record<string, Convo>>({});
  const latest = useRef<Record<string, Convo>>({});
  const [drafts, setDrafts] = useState<Drafts>({});
  const [chatSearch, setChatSearch] = useState('');
  const [pending, setPending] = useState<Record<string, Convo>>({});
  const inFlight = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.resolve().then(() => {
      latest.current = loadConvos();
      setConvos(latest.current);
      setArchive(loadSavedStories());
      setDrafts(loadDrafts());
      setSaved(readList(SAVED));
      setLikes(readList(LIKES));
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (Object.keys(drafts).length) sessionStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
      else sessionStorage.removeItem(DRAFTS_KEY);
    } catch { /* 저장소를 차단해도 화면을 오가는 동안에는 초안을 유지한다. */ }
  }, [drafts, ready]);
  const findStory = (id: string) => stories.find(x => x.id === id) ?? archive.find(x => x.id === id);
  const view = ((): View => {
    const v = sp.get('v'), e = sp.get('e') ?? '';
    const hasEd = OPEN_CAST.some((x) => x.id === e);
    // 홈 질문창에서 넘어온 자유 질문(t) — 사안을 따로 고르지 않았으면 그 캐릭터의 오늘 사안(없으면 맨 앞 사안)으로 연다.
    const free = (sp.get('t') ?? '').trim().slice(0, 200);
    const s = sp.get('s') ?? (free && hasEd ? (topics[e]?.storyId ?? stories[0]?.id ?? '') : '');
    const hasStory = !!findStory(s);
    if (v === 'char' && hasEd) return { v: 'char', editor: e };
    if (v === 'story' && hasStory) return { v: 'story', id: s };
    if (v === 'room' && hasEd && (hasStory || convos[convoKey(s,e)])) {
      const via = sp.get('via') === 'story' ? 'story' : sp.get('via') === 'char' ? 'char' : undefined;
      const t = topics[e];
      const qn = Number(sp.get('q'));
      const opening = sp.get('o') && t?.storyId === s ? t.line : undefined;
      return { v: 'room', id: s, editor: e, via, q: sp.get('q') !== null && qn >= 0 && qn < 3 ? qn : undefined, ask: free || undefined, opening };
    }
    return { v: 'hub' };
  })();
  const steps = useRef(0); // 이 화면 안에서 앞으로 간 횟수 — 0이면 뒤로 갈 앱 내 기록이 없다(직접 들어온 주소).
  const setView = (next: View) => { steps.current += 1; window.history.pushState(null, '', `${window.location.pathname}${viewToQuery(next)}`); };
  /** 화면의 "뒤로" 버튼 — 앱 안에서 온 길이면 브라우저 뒤로 가기와 똑같이, 직접 들어왔으면 지정한 곳으로. */
  const goBack = (fallback: View) => { if (steps.current > 0) { steps.current -= 1; window.history.back(); } else setView(fallback); };
  const viewKey = `${view.v}:${'id' in view ? view.id : ''}:${'editor' in view ? view.editor : ''}`;
  useEffect(() => { window.scrollTo(0, 0); }, [viewKey]);
  const [nav, setNav] = useState<'home' | 'chats' | 'saved'>('home');
  const [who, setWho] = useState(topics.haeun ? 'haeun' : '');
  // 서버가 기억하는 내 좋아요(로그인했을 때만). 서버 집계에 이미 내 표가 들어 있으면 화면에서 한 번 더 더하지 않는다.
  const [mine, setMine] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let alive = true;
    authFetch(`${CMS_API_URL}/api/v2/editor-reactions`).then((r) => (r.ok ? r.json() : null)).then((d: { mine?: Record<string, boolean> } | null) => { if (alive && d?.mine) setMine(d.mine); }).catch(() => { /* 로그아웃이거나 서버 미지원 — 기기 저장값만 쓴다 */ });
    return () => { alive = false; };
  }, []);
  const toggleLike = (id: string) => {
    const on = !likes.includes(id);
    const next = on ? [...likes, id] : likes.filter((x) => x !== id);
    setLikes(next);
    try { localStorage.setItem(LIKES, JSON.stringify(next)); } catch { /* 무시 */ }
    // 서버에도 알린다(로그인했을 때만 센다). 실패해도 화면은 그대로 둔다.
    authFetch(`${CMS_API_URL}/api/v2/editor-reactions/${id}/like`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ liked: on }) })
      .then((r) => { if (r.ok) setMine((m) => ({ ...m, [id]: on })); }).catch(() => { /* 무시 */ });
  };
  const likeCount = (id: string) => (stats[id]?.likes ?? 0) + (likes.includes(id) && !mine[id] ? 1 : 0) - (!likes.includes(id) && mine[id] ? 1 : 0);
  const shownLikes = (id: string) => (likeCount(id) >= MIN_SHOW ? likeCount(id) : 0);
  const shownChats = (id: string) => ((stats[id]?.chats ?? 0) >= MIN_SHOW ? stats[id]?.chats ?? 0 : 0);
  const markChat = (id: string) => { authFetch(`${CMS_API_URL}/api/v2/editor-reactions/${id}/chat`, { method: 'POST' }).catch(() => { /* 무시 */ }); };
  const saveConvo = (story: ChatStory, editor: string, msgs: Msg[]) => {
    const entry = { storyId: story.id, headline: story.headline, editor, at: Date.now(), msgs };
    latest.current = { ...latest.current, [convoKey(story.id, editor)]: entry };
    setConvos(latest.current);
    try { localStorage.setItem(CONVOS, JSON.stringify(latest.current)); } catch { /* 기기 저장을 쓸 수 없는 경우 이번 방문만 유지 */ }
  };
  const [situation, setSituation] = useState<string | null>(null);
  const changeDraft = (storyId: string, editor: string, text: string) => {
    const draft = { storyId, editor, text, at: Date.now() };
    setDrafts(prev => updateDraft(prev, draft));
  };

  // 방을 떠나도 응답을 원래 대화에 연결한다. 같은 방에서만 중복 전송을 막는다.
  const sendQuestion = (story: ChatStory, editor: string, question: string, source: QuestionSource) => {
    const text = question.trim().slice(0, QUESTION_LIMIT);
    const key = convoKey(story.id, editor);
    if (!text || inFlight.current.has(key)) return;
    const previous = latest.current[key]?.msgs ?? [];
    const history = source === 'retry' ? previous.slice(0, -2) : previous;
    const msgs: Msg[] = [...history, { role: 'user', text }];
    const entry = { storyId: story.id, headline: story.headline, editor, at: Date.now(), msgs };
    inFlight.current.add(key);
    setPending(prev => ({ ...prev, [key]: entry }));
    if (source === 'typed') changeDraft(story.id, editor, '');
    if (!recentHistory(history).length && source !== 'retry') markChat(editor);
    void ask(story, editor, situation, text, history).then(answer => {
      saveConvo(story, editor, [...msgs, answer]);
      inFlight.current.delete(key);
      setPending(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    });
  };
  const toggleSave = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    const snapshots = next.map(findStory).filter((x): x is ChatStory => !!x);
    setArchive(snapshots);
    try {
      localStorage.setItem(SAVED, JSON.stringify(next));
      localStorage.setItem('cc-stories', JSON.stringify(snapshots));
    } catch { /* 이번 방문만 유지 */ }
  };
  const story = view.v === 'story' || view.v === 'room' ? findStory(view.id) : undefined;
  const roomKey = view.v === 'room' ? convoKey(view.id, view.editor) : '';
  const past = convos[roomKey];
  const theme = 'editor' in view ? designs[view.editor] : undefined;
  const pinned = saved.map(findStory).filter((x): x is ChatStory => !!x);

  return (
    <div className="cc" style={theme && ({ '--accent': theme.accent, '--tint': theme.tint } as CSSProperties)}>
      <style>{CHARACTER_CHAT_CSS}</style>
      <div className={`cc-col${view.v === 'room' ? ' cc-thread' : ''}${view.v === 'hub' || view.v === 'char' ? ' cc-wide' : ''}`}>
        {view.v === 'hub' && (
          <>
            <header className="cc-brand">
              <Link href="/" className="cc-logo" aria-label="LENS 홈으로">LENS<em>Talk</em><svg width="23" height="22" viewBox="0 0 24 22" aria-hidden><path d="M12 1C5 1 1 4.5 1 10c0 3.2 1.8 5.9 5 7.5L4.8 21l6-2.2C18 19.2 23 15.8 23 10S18.5 1 12 1" fill="currentColor"/><path d="M7 9.8h.1m4.8 0h.1m4.8 0h.1" stroke="#18131f" strokeWidth="2.6" strokeLinecap="round"/></svg></Link>
              <nav className="cc-nav" aria-label="에디터 톡 메뉴">
              <div className="cc-pill">
                {NAV_ITEMS.map(([k, l, d]) => (
                  <button key={k} aria-current={nav === k ? 'page' : undefined} onClick={() => setNav(k)}>
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
                    <span>{l}</span>
                  </button>
                ))}
              </div>
              </nav>
            </header>
            {nav === 'home' && <TalkHome
              stories={stories} topics={topics} saved={saved} likes={likes} onSave={toggleSave}
              onLike={toggleLike} selected={who} onSelect={setWho}
              onProfile={editor => setView({ v: 'char', editor })}
              onStory={id => setView({ v: 'story', id })}
              hasChat={(editor, id) => !!(convos[convoKey(id, editor)] || pending[convoKey(id, editor)])}
              onStart={(editor, id) => setView({ v: 'room', editor, id, opening: topics[editor]?.line })}
            />}
            {nav === 'chats' && ready && <ConversationList convos={convos} pending={pending} drafts={drafts}
              headlineOf={id => findStory(id)?.headline} query={chatSearch} onQuery={setChatSearch}
              onOpen={(id, editor) => setView({ v: 'room', id, editor })} onBrowse={() => setNav('home')} />}
            {nav === 'saved' && <div className="cc-heading"><h1>저장한 기사</h1><small>이 기기에 저장돼요</small></div>}
            {nav === 'saved' && (
              saved.length === 0 ? <p className="cc-empty">기사 옆의 책갈피를 눌러 여기에 담아 보세요.</p> : (
                <ul className="cc-list">
                  {saved.filter(id => !findStory(id)).map(id => <li key={id} className="cc-empty">이전 지면의 기사 정보가 남아 있지 않아요. <button onClick={() => toggleSave(id)}>저장 해제</button></li>)}
                  {pinned.map((x) => (
                    <li key={x.id}>
                      <button className="cc-card" onClick={() => setView({ v: 'story', id: x.id })}>
                        <span className="cc-thumb" style={x.photo ? { backgroundImage: `url(${x.photo})` } : undefined} />
                        <span className="cc-card-tx"><span className="cc-cat">{x.category}</span><b>{x.headline}</b><span className="cc-deck">{x.deck}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            )}
          </>
        )}

        {view.v === 'char' && <CharIntro liked={likes.includes(view.editor)} likeCount={shownLikes(view.editor)} chats={shownChats(view.editor)} onLike={() => toggleLike(view.editor)} editorId={view.editor} stories={stories} topics={topics} saved={saved} onSave={toggleSave} onBack={() => goBack({ v: 'hub' })} onAsk={(sid, qi, opening) => setView({ v: 'room', id: sid, editor: view.editor, opening, via: 'char', q: qi })} onStart={(sid, opening) => setView({ v: 'room', id: sid, editor: view.editor, opening, via: 'char' })} onTopic={(sid) => setView({ v: 'story', id: sid })} />}

        {view.v === 'story' && story && (
          <>
            <div className={`cc-hero cc-hero-char cc-story-hero${portraitOf(story.mainEditor) ? '' : ' cc-hero-sm'}`} style={{ background: edOf(story.mainEditor)?.tone.bg }}>
              <EditorPortrait editorId={story.mainEditor} large className={portraitOf(story.mainEditor) ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={portraitOf(story.mainEditor) ?? edOf(story.mainEditor)?.image ?? ''} />
              <button className="cc-back cc-float" onClick={() => goBack({ v: 'hub' })} aria-label="뒤로">‹</button>
              <span className="cc-hero-tag">{displayName(story.mainEditor)} · {edOf(story.mainEditor)?.role}</span>
            </div>
            <section className="cc-sheet">
              <div className="cc-sheet-row">
                <h1>{story.headline}</h1>
                {story.photo && <span className="cc-sheet-photo" style={{ backgroundImage: `url(${story.photo})` }} aria-hidden />}
              </div>
              <p className="cc-deck">{story.deck}</p>
              {story.category && <span className="cc-cat">{story.category}</span>}
            </section>
            <StoryPerspectives story={story} hasChat={editor => !!(convos[convoKey(story.id, editor)] || pending[convoKey(story.id, editor)])}
              onStart={editor => setView({ v: 'room', id: story.id, editor, via: 'story' })}
              onGuide={() => setView({ v: 'room', id: story.id, editor: 'penguin', via: 'story' })} />
            {!!story.bullets.length && <>
              <h2 className="cc-h">기사에서 더 읽기</h2>
              <StoryBullets bullets={story.bullets} />
            </>}
            <div className="cc-cta">
              <button className="cc-go" onClick={() => setView({ v: 'room', id: story.id, editor: story.mainEditor, via: 'story' })}>{josa(displayName(story.mainEditor), '와/과')} 대화하기</button>
              <button className="cc-save" aria-pressed={saved.includes(story.id)} onClick={() => toggleSave(story.id)} aria-label="저장">{saved.includes(story.id) ? '★' : '☆'}</button>
            </div>
          </>
        )}

        {view.v === 'room' && !story && past && (
          <div className="cc-room">
            <header className="cc-top"><button className="cc-back" aria-label="뒤로" onClick={() => goBack({ v: 'hub' })}>‹</button><b>{past.headline ?? '지난 대화'}</b></header>
            <div className="cc-stage">
              <p className="cc-empty">지난 지면의 대화예요. 기사 정보가 없어 기록만 볼 수 있어요.</p>
              {past.msgs.map((m,i) => <div key={i} className={m.role === 'user' ? 'cc-msg cc-me' : 'cc-msg cc-ed'}><p>{m.text}</p></div>)}
            </div>
          </div>
        )}
        {view.v === 'room' && ready && story && (
          <Room key={roomKey} story={story} editorId={view.editor} opening={view.opening}
            autoQ={view.ask ?? (view.q !== undefined ? scriptOf(view.editor).replies[view.q] : undefined)}
            firstQuestion={view.via === 'story' ? perspectivesOf(story).find(p => p.editor === view.editor)?.question : undefined}
            msgs={pending[roomKey]?.msgs ?? past?.msgs ?? []} busy={!!pending[roomKey]}
            draft={drafts[roomKey]?.text ?? ''} onDraft={text => changeDraft(story.id, view.editor, text)}
            onSend={(text, source) => sendQuestion(story, view.editor, text, source)}
            situation={situation} onSituation={setSituation}
            onBack={() => goBack(view.via === 'story' ? { v: 'story', id: story.id } : view.via === 'char' ? { v: 'char', editor: view.editor } : { v: 'hub' })}
            onTopic={() => setView({ v: 'story', id: story.id })}
            onSwitch={editor => setView({ v: 'room', id: story.id, editor, via: view.via })} />
        )}
      </div>
    </div>
  );
}

function StoryBullets({ bullets }: { bullets: string[] }) {
  const [more, setMore] = useState(false);
  const shown = more ? bullets : bullets.slice(0, 3);
  return (
    <div className="cc-detail">
      {shown.map((b, i) => <p key={i}>{b}</p>)}
      {bullets.length > 3 && <button className="cc-more" onClick={() => setMore(!more)}>{more ? '접기 ⌃' : '더보기 ⌄'}</button>}
    </div>
  );
}

type QuestionSource = 'typed' | 'suggested' | 'retry';
interface RoomProps {
  story: ChatStory;
  editorId: string;
  opening?: string;
  autoQ?: string;
  firstQuestion?: string;
  msgs: Msg[];
  busy: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onSend: (question: string, source: QuestionSource) => void;
  situation: string | null;
  onSituation: (value: string | null) => void;
  onBack: () => void;
  onTopic: () => void;
  onSwitch: (id: string) => void;
}

function Room({ autoQ, firstQuestion, story, editorId, opening, msgs, busy, draft, onDraft, onSend,
  situation, onSituation, onBack, onTopic, onSwitch }: RoomProps) {
  const ed = edOf(editorId);
  const sc = scriptOf(editorId);
  const suggestions = firstQuestion ? [firstQuestion, ...sc.replies.slice(0, 2)] : sc.replies;
  const [sug, setSug] = useState(!msgs.length && !autoQ && !draft);
  const [panel, setPanel] = useState<'editor' | 'situation' | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (!autoQ || started.current) return;
    started.current = true;
    if (busy || msgs.some(m => m.role === 'user' && m.text === autoQ)) return;
    onSend(autoQ, 'suggested');
  }, [autoQ, busy, msgs, onSend]);
  // 이전 메시지를 읽는 중이면 새 답변이나 입력창 높이 변화로 위치를 옮기지 않는다.
  const timeline = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useLayoutEffect(() => {
    const el = timeline.current;
    if (!el || !msgs.length) return;
    if (follow.current) el.scrollTop = el.scrollHeight;
  }, [msgs, draft, panel, sug]);
  useEffect(() => {
    const el = timeline.current;
    if (!el || !msgs.length) return;
    const observer = new ResizeObserver(() => {
      if (follow.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [msgs.length]);
  if (!ed) return null;
  const send = (question: string, source: QuestionSource) => {
    if (busy) return;
    follow.current = true;
    setSug(false);
    setPanel(null);
    onSend(question, source);
  };
  const label = (
    <span className="cc-name"><Face id={editorId} size={28} /><em>{editorName(ed)}</em></span>
  );
  return (
    <div className="cc-room">
      <header className="cc-top cc-room-top">
        <button className="cc-back" onClick={onBack} aria-label="뒤로">‹</button>
        <button className="cc-who" onClick={onTopic} aria-label="이 사안 소개 보기"><Face id={editorId} size={34} /><span><b>{editorName(ed)} · {ed.role}</b><small>{story.headline}</small></span></button>
        <button className="cc-alternate" aria-expanded={panel === 'editor'} onClick={() => setPanel(panel === 'editor' ? null : 'editor')}>에디터 변경</button>
      </header>
      {panel === 'editor' && <div className="cc-switch">{OPEN_CAST.filter((e) => e.id !== editorId).map((e) => <button key={e.id} onClick={() => onSwitch(e.id)} aria-label={josa(editorName(e), '와/과') + ' 이야기하기'}><Face id={e.id} size={38} /><small>{editorName(e)}</small></button>)}</div>}
      <div className="cc-stage" ref={timeline} onScroll={e => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 24;
      }}>
        <div className="cc-scene">
          <b>{story.category || '대화 중인 기사'}</b>
          <button onClick={onTopic}>{story.headline} ↗</button>
          {story.deck && story.deck !== story.headline && <span>{story.deck}</span>}
        </div>
        <div className="cc-msg cc-ed">{label}<p>{opening && opening !== story.deck && opening !== story.headline ? opening : sc.hello}</p></div>
        {msgs.map((m, i) => m.role === 'user' ? (
          <div key={i} className="cc-msg cc-me"><p>{m.text}</p></div>
        ) : (
          <div key={i} className="cc-msg cc-ed">{label}<p>{m.text}</p>
            {m.notice && m.notice !== '로그인 필요' && <small>{m.notice}</small>}
            {i === msgs.length - 1 && msgs[i-1]?.role === 'user' && (m.failure || m.notice === '로그인 필요') && (
              <div className="cc-retry">
                {(m.failure === 'login' || m.notice === '로그인 필요') && (
                  <Link href="/login" onClick={() => rememberReturnTo(window.location.pathname + viewToQuery({ v: 'room', id: story.id, editor: editorId }))}>로그인하고 돌아오기</Link>
                )}
                <button disabled={busy} onClick={() => send(msgs[i-1].text, 'retry')}>다시 보내기</button>
              </div>
            )}
            {m.evidence && m.evidence.length > 0 && <ul className="cc-ev">{m.evidence.slice(0, 4).map((e, j) => <li key={j}>{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer">{e.title}</a> : e.title}</li>)}</ul>}
          </div>
        ))}
        {busy && <div className="cc-msg cc-ed">{label}<p className="cc-dots" role="status">지면을 넘겨 보는 중…</p></div>}
      </div>
      <footer className="cc-input">
        <div className="cc-tools">
          <button aria-expanded={panel === 'situation'} onClick={() => { setPanel(panel === 'situation' ? null : 'situation'); setSug(false); }}>{situation ?? '+ 내 상황 설정'}</button>
          <button aria-expanded={sug} onClick={() => { setPanel(null); setSug(!sug); }}>추천 질문 {sug ? '−' : '+'}</button>
        </div>
        {panel === 'situation' && <div className="cc-sit">
          <button onClick={() => { onSituation(null); setPanel(null); }}>설정 안 함</button>
          {SITUATIONS.map((s) => <button key={s.id} aria-pressed={situation === s.label} onClick={() => { onSituation(s.label); setPanel(null); }}>{s.label}</button>)}
        </div>}
        {sug && <div className="cc-sug">{suggestions.map((r) => <button key={r} disabled={busy} onClick={() => send(r, 'suggested')}>{r}</button>)}</div>}
        <QuestionForm name={editorName(ed)} text={draft} busy={busy} onChange={onDraft}
          onSubmit={question => send(question, 'typed')} />
        <p className="cc-notice">AI 에디터는 기사에 근거해 답하며 투자 판단을 대신하지 않아요.</p>
      </footer>
    </div>
  );
}

function CharIntro({ liked, likeCount, chats, onLike, editorId, stories, topics, saved, onSave, onBack, onStart, onAsk, onTopic }: { liked: boolean; likeCount: number; chats: number; onLike: () => void; editorId: string; stories: ChatStory[]; topics: EditorTopics; saved: string[]; onSave: (id: string) => void; onBack: () => void; onStart: (storyId: string, opening?: string) => void; onAsk: (storyId: string, qIdx: number, opening?: string) => void; onTopic: (storyId: string) => void }) {
  const e = edOf(editorId);
  const sc = scriptOf(editorId);
  const pe = personaOf(editorId);
  if (!e) return null;
  const t = topics[editorId];
  const st = t ? stories.find((x) => x.id === t.storyId) : undefined;
  const por = portraitOf(editorId);
  const current = st ?? stories[0];
  const startId = current?.id;
  const bubble = (text: string) => <div className="cc-msg cc-ed cc-ci-b"><span className="cc-name"><Face id={editorId} size={28} /><em>{editorName(e)}</em></span><p>{text}</p></div>;
  return (
    <div className="cc-ci">
      <div className="cc-ci-hero" style={{ background: e.tone.bg }}>
        <EditorPortrait editorId={editorId} large className={por ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={por ?? e.image} />
        <button className="cc-back cc-float" onClick={onBack} aria-label="뒤로">‹</button>
        <div className="cc-ci-say">
          {/* 음성이 있으면 음성이 읽는 대본(intro)을 그대로 보여 준다 — 듣는 말과 보이는 말이 같도록. */}
          <p>{e.voice && e.voiceText ? e.voiceText.split('\n\n').map((t) => <span key={t} style={{ display: 'block' }}>{t}</span>) : pe.greet}</p>
          <Greeting key={e.id} editor={e} />
        </div>
      </div>
      <div className="cc-ci-body">
        <div className="cc-ci-head">
          <div><h1>{editorName(e)}</h1><span>{!e.guide && e.nickname + ' · '}{e.role}</span></div>
          <button className="cc-heart" aria-label={e.nickname + ' 좋아요'} aria-pressed={liked} onClick={onLike}>{liked ? '♥' : '♡'}{likeCount > 0 ? ` ${compact(likeCount)}` : ''}</button>
        </div>
        <div className="cc-tags cc-ci-traits">{pe.traits.map((x) => <span key={x}>{x}</span>)}{chats > 0 && <span>💬 {compact(chats)}명이 대화했어요</span>}</div>
        {current && <button className="cc-ci-topic" onClick={() => onTopic(current.id)}><small>이 기사로 대화해요 · 자세히 보기 →</small><b>{current.headline}</b></button>}
        <h2 className="cc-ci-h">바로 물어보기</h2>
        <div className="cc-ci-qs">{sc.replies.map((r, i) => <button key={r} disabled={!startId} onClick={() => startId && onAsk(startId, i, t?.line)}>{r}</button>)}</div>
        <div className="cc-ci-talk">
          {bubble(pe.intro)}
          {bubble(pe.likes)}
        </div>
        <div className="cc-cta">
        <button className="cc-go" disabled={!startId} onClick={() => startId && onStart(startId, t?.line)}>{josa(editorName(e), '와/과')} 대화 시작하기</button>
        {current && <button className="cc-save" aria-pressed={saved.includes(current.id)} onClick={() => onSave(current.id)} aria-label="저장">{saved.includes(current.id) ? '★' : '☆'}</button>}
        </div>
      </div>
    </div>
  );
}
