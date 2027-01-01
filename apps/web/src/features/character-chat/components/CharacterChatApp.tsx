'use client';

import { josa } from '@/shared/lib/content/josa';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { readTalkDraft, saveTalkDraft } from '@/shared/lib/talkDraft';
import { useRouter, useSearchParams } from 'next/navigation';
import { SITUATIONS } from '@ailens/domain';
import { OPEN_CAST, castOf } from '../lib/cast';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { authFetch, NotSignedInError } from '@/shared/lib/auth/authFetch';
import type { ChatStory, EditorTopics, TalkPicks, TalkScene } from '../types';
import { scriptOf, portraitOf, personaOf } from '../lib/editorScript';
import { EditorPortrait, HOME_EDITORS } from '@/entities/editor';
import { useAuth } from '@/entities/user';
import { Marked } from '@/shared/ui/article/Marked';
import { rememberReturnTo } from '@/shared/lib/auth/returnTo';
import { convoKey, loadConvos, loadSavedStories, readList, recentHistory, type Convo, type Msg } from '../lib/localHistory';
import { editorFullName, editorName, designs } from '../lib/editorTheme';
import { Greeting } from './Greeting';
import { QuestionForm } from './QuestionForm';
import { ConversationList } from './ConversationList';
import { DRAFTS_KEY, loadDrafts, updateDraft, type Drafts } from '../lib/threads';
import { EditorProfileNotes, OtherEditorProfiles } from './EditorProfileNotes';
import { StoryPerspectives } from './StoryPerspectives';
import { perspectivesOf } from '../lib/storyPerspectives';
import { characterCount, questionContext, waitForReply } from '../lib/questionRequest';
import { isLifeId, LIFE_TITLE, lifeOpeningReply } from '../lib/lifeQuestions';
import { TalkHome } from './TalkHome';
import { CHARACTER_CHAT_CSS } from './characterChatCss';

// 캐릭터 챗 목적지 — 허브(오늘의 사안·에디터) → 사안 소개(캐스트) → 대화방. 구조는 캐릭터 챗 서비스의 일반적인 흐름을 따르되
// 대화의 재료는 오늘 지면이고 답은 기사 근거로만 한다. 말투 서버 지원 전 1단계라 질문 뒤에 에디터 시점 지시를 붙여 기존 챗으로 보낸다.
type View = { v: 'hub' } | { v: 'char'; editor: string } | { v: 'story'; id: string } | { v: 'room'; id: string; editor: string; opening?: string; via?: 'story' | 'char'; q?: number; ask?: string; /** 고른 문장의 순서(1부터). 방의 첫 말이 된다. */ pick?: number; /** 메인 화면에서 바로 들어온 방. 뒤로 가면 메인의 에디터 톡으로 간다. */ from?: 'home' };
type Ev = NonNullable<Msg['evidence']>[number];

// 화면 상태를 주소의 쿼리(?v=char&e=…)에 담아 브라우저 뒤로·앞으로 가기가 화면 단위로 동작하게 한다.
// window.history.pushState 는 Next 가 useSearchParams 와 동기화해 주므로 서버 재요청 없이 화면만 바뀐다.
const viewToQuery = (v: View): string => {
  const q = new URLSearchParams();
  if (v.v === 'hub') return '';
  q.set('v', v.v);
  if (v.v === 'char') q.set('e', v.editor);
  if (v.v === 'story') q.set('s', v.id);
  if (v.v === 'room') { q.set('s', v.id); q.set('e', v.editor); if (v.via) q.set('via', v.via); if (v.pick) q.set('o', String(v.pick)); if (v.from) q.set('from', v.from); if (v.q !== undefined) q.set('q', String(v.q));  }
  return `?${q.toString()}`;
};
const edOf = castOf;
function displayName(id: string) {
  const editor = edOf(id);
  return editor ? editorName(editor) : '에디터';
}
const AI_NOTE = 'AI가 만든 가상 인물이며 답변도 AI가 씁니다.';
const SAVED = 'cc-saved';
const CONVOS = 'cc-convos';
const LIKES = 'cc-likes';
const PREFERRED_EDITOR = 'cc-preferred-editor';
/** 서버가 집계한 에디터별 수치(좋아요·대화 수). 집계 API가 붙기 전에는 비어 있고, 값이 0이면 화면에 표시하지 않는다(지어낸 숫자를 보이지 않는다). */
export type EditorStats = Record<string, { likes?: number; chats?: number }>;
/** 숫자가 너무 작으면 오히려 썰렁해 보이므로 이 값 이상일 때만 보여 준다. */
const MIN_SHOW = 10;
const compact = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}천` : String(n));
function LensHomeLink() {
  return (
    <Link href="/" className="cc-lens-home">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 12H4m7-7-7 7 7 7" />
      </svg>
      LENS 홈
    </Link>
  );
}

const NAV_ITEMS = [
  ['home', '둘러보기', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z'],
  ['chats', '내 대화', 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'],
  ['saved', '저장', 'M6 3h12v18l-6-4-6 4z'],
] as const;

async function ask(story: ChatStory | undefined, question: string, suffix: string, hist: Msg[], signal: AbortSignal): Promise<Msg> {
  try {
    const res = await authFetch(`${CMS_API_URL}/api/v2/lens-chat`, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: question + suffix,
        editor_question: question,
        history: recentHistory(hist).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
        // 이 방의 사안 — 서버가 서버에서 원문을 읽어 첫 번째 근거 후보로 쓴다.
        ...(story && { story_id: story.id, story_title: story.headline }),
        prev_evidence: hist.findLast(m => m.evidence?.length)?.evidence,
      }),
    });
    if (res.status === 401) return { role: 'editor', text: '로그인이 풀렸어요. 다시 로그인하시면 이어서 답해 드려요.', failure: 'login' };
    if (res.status === 429) return { role: 'editor', failure: 'retry', text: '지금 요청이 몰려 있어요. 잠시 뒤 다시 물어봐 주세요.' };
    if (!res.ok) return { role: 'editor', failure: 'retry', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    const d = (await res.json()) as { text?: string; evidence?: Ev[]; notice?: string };
    if (typeof d.text !== 'string') return { role: 'editor', failure: 'retry', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    if (!story && !d.evidence?.length && d.notice?.startsWith('근거 부족')) {
      return {
        role: 'editor', text: '이 질문에 바로 답할 수 있는 보도를 찾지 못했어요. 지역이나 시점, 정책 이름을 알고 계시면 그 정보로 다시 찾아볼게요.',
      };
    }
    return { role: 'editor', text: d.text, evidence: d.evidence, notice: d.notice };
  } catch (e) {
    if (signal.aborted) throw signal.reason;
    const login = e instanceof NotSignedInError;
    return { role: 'editor', text: login ? '로그인하시면 에디터와 대화할 수 있어요.' : '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.', failure: login ? 'login' : 'retry' };
  }
}

function Face({ id, size }: { id: string; size: number }) {
  const e = edOf(id);
  if (!e) return null;
  return <EditorPortrait editorId={id} size={size} src={portraitOf(id) ?? e.image} className="cc-face" style={{ width: size, height: size, background: e.tone.bg }} />;
}

export function CharacterChatApp({ stories, topics, picks, stats = {} }: { stories: ChatStory[]; topics: EditorTopics; picks: TalkPicks; stats?: EditorStats }) {
  const sp = useSearchParams();
  useEffect(() => {
    const url = new URL(window.location.href);
    const query = url.searchParams;
    if (!query.has('t') && !(query.get('v') === 'room' && url.pathname === '/character-chat')) return;
    const question = query.get('t')?.trim().slice(0, 200);
    query.delete('t');
    if (query.get('v') === 'room') {
      url.pathname = '/character-chat/room';
      const draft = question && saveTalkDraft(question);
      if (draft) query.set('draft', draft);
    }
    window.history.replaceState(null, '', url);
  }, [sp]);
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const canSend = !authLoading && isAuthenticated;
  const [saved, setSaved] = useState<string[]>([]);
  const [likes, setLikes] = useState<string[]>([]);
  const [archive, setArchive] = useState<ChatStory[]>([]);
  const [convos, setConvos] = useState<Record<string, Convo>>({});
  const latest = useRef<Record<string, Convo>>({});
  const [drafts, setDrafts] = useState<Drafts>({});
  const [chatSearch, setChatSearch] = useState('');
  const [sceneChoice, setSceneChoice] = useState<TalkScene>();
  const [pending, setPending] = useState<Record<string, Convo>>({});
  const inFlight = useRef(new Map<string, AbortController>());
  const [ready, setReady] = useState(false);
  const [chosen, setWho] = useState(topics.haeun ? 'haeun' : '');
  // 메인 화면에서 누른 에디터(?e=)가 있으면 그 에디터를 먼저 보인다.
  const linked = sp.get('v') ? null : sp.get('e');
  const who = linked && OPEN_CAST.some(editor => !editor.guide && editor.id === linked) ? linked : chosen;
  const scene = sceneChoice ?? (who === 'soyul' ? 'spring' : 'winter');
  useEffect(() => {
    void Promise.resolve().then(() => {
      latest.current = loadConvos();
      setConvos(latest.current);
      setArchive(loadSavedStories());
      setDrafts(loadDrafts());
      setSaved(readList(SAVED));
      const savedLikes = readList(LIKES);
      setLikes(savedLikes);
      try {
        const preferred = localStorage.getItem(PREFERRED_EDITOR);
        const valid = (id: string | null) => OPEN_CAST.some(editor => !editor.guide && editor.id === id);
        const next = valid(preferred) ? preferred : savedLikes.find(valid);
        if (next) setWho(next);
      } catch { /* 기본 에디터를 그대로 쓴다. */ }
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
    const free = ready ? readTalkDraft(sp.get('draft')) : undefined;
    const s = sp.get('s') ?? (sp.has('draft') && hasEd ? (topics[e]?.storyId ?? stories[0]?.id ?? '') : '');
    const hasStory = !!findStory(s);
    if (v === 'char' && hasEd) return { v: 'char', editor: e };
    if (v === 'story' && hasStory) return { v: 'story', id: s };
    if (v === 'room' && hasEd && (hasStory || isLifeId(s) || convos[convoKey(s,e)])) {
      if (isLifeId(s)) return { v: 'room', id: s, editor: e };
      const via = sp.get('via') === 'story' ? 'story' : sp.get('via') === 'char' ? 'char' : undefined;
      const qn = Number(sp.get('q'));
      const n = Number(sp.get('o'));
      const line = picks[e]?.[n - 1];
      const pick = line?.storyId === s ? n : undefined;
      const from = sp.get('from') === 'home' ? 'home' : undefined;
      return { v: 'room', id: s, editor: e, via, from, pick, q: sp.get('q') !== null && qn >= 0 && qn < 3 ? qn : undefined, ask: free || undefined, opening: pick ? line?.line : undefined };
    }
    return { v: 'hub' };
  })();
  const steps = useRef(0); // 이 화면 안에서 앞으로 간 횟수 — 0이면 뒤로 갈 앱 내 기록이 없다(직접 들어온 주소).
  const setView = (next: View) => { steps.current += 1; window.history.pushState(null, '', (next.v === 'room' ? '/character-chat/room' : '/character-chat') + viewToQuery(next)); };
  /** 화면의 "뒤로" 버튼 — 앱 안에서 온 길이면 브라우저 뒤로 가기와 똑같이, 직접 들어왔으면 지정한 곳으로. */
  const goBack = (fallback: View) => { if (steps.current > 0) { steps.current -= 1; window.history.back(); } else setView(fallback); };
  const viewKey = `${view.v}:${'id' in view ? view.id : ''}:${'editor' in view ? view.editor : ''}`;
  useEffect(() => { window.scrollTo(0, 0); }, [viewKey]);
  const [nav, setNav] = useState<'home' | 'chats' | 'saved'>('home');
  const selectEditor = (id: string) => {
    if (id !== who) setSceneChoice(undefined);
    setWho(id);
    if (linked) window.history.replaceState(null, '', `${window.location.pathname}?e=${id}`);
    try { localStorage.setItem(PREFERRED_EDITOR, id); } catch { /* 현재 화면에서 선택은 유지한다. */ }
  };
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
  const saveConvo = (entry: Convo) => {
    latest.current = { ...latest.current, [convoKey(entry.storyId, entry.editor)]: entry };
    setConvos(latest.current);
    try { localStorage.setItem(CONVOS, JSON.stringify(latest.current)); } catch { /* 기기 저장을 쓸 수 없는 경우 이번 방문만 유지 */ }
  };
  const [situation, setSituation] = useState<string | null>(null);
  const changeDraft = (storyId: string, editor: string, text: string) => {
    const draft = { storyId, editor, text, at: Date.now() };
    setDrafts(prev => updateDraft(prev, draft));
  };

  // 방을 떠나도 응답을 원래 대화에 연결한다. 같은 방에서만 중복 전송을 막는다.
  const sendQuestion = (id: string, story: ChatStory | undefined, editor: string, question: string, source: QuestionSource) => {
    const text = question.trim();
    const key = convoKey(id, editor);
    if (!canSend || !text || inFlight.current.has(key)) return;
    const { suffix, limit } = questionContext(story?.headline ?? '', edOf(editor)?.nickname ?? '에디터', scriptOf(editor).focus, story ? situation : null, !story);
    if (characterCount(text) > limit) return;
    const controller = new AbortController();
    const previous = latest.current[key]?.msgs ?? [];
    const history = source === 'retry' ? previous.slice(0, -2) : previous;
    const msgs: Msg[] = [...history, { role: 'user', text }];
    const headline = story?.headline ?? (previous.find(m => m.role === 'user')?.text ?? text).replace(/\s+/g, ' ').slice(0, 80);
    const entry = { storyId: id, headline, editor, at: Date.now(), msgs };
    if (source === 'typed') changeDraft(id, editor, '');
    if (!story) {
      const quickReply = lifeOpeningReply(text, recentHistory(history));
      if (quickReply) {
        saveConvo({ ...entry, msgs: [...msgs, quickReply] });
        return;
      }
    }
    inFlight.current.set(key, controller);
    setPending(prev => ({ ...prev, [key]: entry }));
    if (!recentHistory(history).length && source !== 'retry') markChat(editor);
    void waitForReply(ask(story, text, suffix, history, controller.signal), controller).catch((error): Msg => ({
      role: 'editor', failure: 'retry',
      text: error instanceof DOMException && error.name === 'TimeoutError'
        ? '답변이 늦어져 기다리기를 끝냈어요. 같은 질문을 다시 보낼 수 있어요.'
        : '답변 기다리기를 중단했어요. 같은 질문을 다시 보낼 수 있어요.',
    })).then(answer => {
      saveConvo({ ...entry, at: Date.now(), msgs: [...msgs, answer] });
      inFlight.current.delete(key);
      setPending(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    });
  };
  /** 그 에디터가 그 기사에서 고른 문장이 있으면 순서(1부터). 방의 첫 말로 쓴다. */
  const pickOf = (editor: string, id: string) => {
    const index = picks[editor]?.findIndex(p => p.storyId === id) ?? -1;
    return index < 0 ? undefined : index + 1;
  };
  const prepareLifeQuestion = (editor: string, text: string) => {
    const id = `life-${crypto.randomUUID()}`;
    changeDraft(id, editor, text);
    setView({ v: 'room', id, editor });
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
  const lifeRoom = view.v === 'room' && isLifeId(view.id);
  const theme = 'editor' in view ? designs[view.editor] : undefined;
  const pinned = saved.map(findStory).filter((x): x is ChatStory => !!x);

  return (
    <div className="cc cc-talk" data-scene={scene} style={theme && ({ '--accent': theme.accent, '--tint': theme.tint } as CSSProperties)}>
      <style>{CHARACTER_CHAT_CSS}</style>
      <div className={`cc-col${view.v === 'room' ? ' cc-thread' : ''}${view.v === 'hub' || view.v === 'char' ? ' cc-wide' : ''}`}>
        {view.v === 'hub' && (
          <>
            <header className="cc-brand">
              <div className="cc-brand-start">
                <LensHomeLink />
                <Link href="/" className="cc-logo" aria-label="LENS 홈으로">LENS<em>Talk</em></Link>
              </div>
              <nav className="cc-nav" aria-label="에디터 톡 메뉴">
              <div className="cc-pill">
                {NAV_ITEMS.map(([k, l, d]) => (
                  <button key={k} aria-current={nav === k ? 'page' : undefined} onClick={() => setNav(k)}>
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
                    <span>{l}</span>
                  </button>
                ))}
                {!authLoading && !isAuthenticated && (
                  <Link href="/login" prefetch={false} className="cc-login-link"
                    onClick={() => rememberReturnTo(window.location.pathname)}>로그인</Link>
                )}
              </div>
              </nav>
            </header>
            {nav === 'home' && <TalkHome
              stories={stories} topics={topics} picks={picks} likes={likes} onPrepare={prepareLifeQuestion}
              onLike={toggleLike} selected={who} onSelect={selectEditor} scene={scene} onScene={setSceneChoice}
              onProfile={editor => setView({ v: 'char', editor })}
              onStory={id => setView({ v: 'story', id })}
              hasChat={(editor, id) => !!(convos[convoKey(id, editor)] || pending[convoKey(id, editor)])}
              onPick={(editor, index) => setView({ v: 'room', editor, id: picks[editor][index].storyId, pick: index + 1 })}
              onStart={(editor, id) => setView({ v: 'room', editor, id, pick: pickOf(editor, id) })}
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

        {view.v === 'char' && <CharIntro liked={likes.includes(view.editor)} likeCount={shownLikes(view.editor)} chats={shownChats(view.editor)} onLike={() => toggleLike(view.editor)} editorId={view.editor} stories={stories} topics={topics} saved={saved} onSave={toggleSave} onBack={() => goBack({ v: 'hub' })} onAsk={(sid, qi) => setView({ v: 'room', id: sid, editor: view.editor, pick: pickOf(view.editor, sid), via: 'char', q: qi })} onStart={sid => setView({ v: 'room', id: sid, editor: view.editor, pick: pickOf(view.editor, sid), via: 'char' })} onTopic={(sid) => setView({ v: 'story', id: sid })} onProfile={editor => setView({ v: 'char', editor })} />}

        {view.v === 'story' && story && (
          <>
            <div className={`cc-hero cc-hero-char cc-story-hero${portraitOf(story.mainEditor) ? '' : ' cc-hero-sm'}`} style={{ background: edOf(story.mainEditor)?.tone.bg }}>
              <EditorPortrait editorId={story.mainEditor} large className={portraitOf(story.mainEditor) ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={portraitOf(story.mainEditor) ?? edOf(story.mainEditor)?.image ?? ''} />
              <button className="cc-back cc-float" onClick={() => goBack({ v: 'hub' })} aria-label="뒤로">‹</button>
              <LensHomeLink />
              <span className="cc-hero-tag">{edOf(story.mainEditor) && editorFullName(edOf(story.mainEditor)!)} · AI 에디터</span>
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

        {view.v === 'room' && !story && !lifeRoom && past && (
          <div className="cc-room">
            <header className="cc-top">
              <button className="cc-back" aria-label="뒤로" onClick={() => goBack({ v: 'hub' })}>‹</button>
              <b>{past.headline ?? '지난 대화'}</b>
              <LensHomeLink />
            </header>
            <div className="cc-stage">
              <p className="cc-empty">지난 지면의 대화예요. 기사 정보가 없어 기록만 볼 수 있어요.</p>
              {past.msgs.map((m,i) => <div key={i} className={m.role === 'user' ? 'cc-msg cc-me' : 'cc-msg cc-ed'}><p>{m.role === 'user' ? m.text : <Marked text={m.text} />}</p></div>)}
            </div>
          </div>
        )}
        {view.v === 'room' && ready && (story || lifeRoom) && (
          <Room key={roomKey} roomId={view.id} story={story} editorId={view.editor} opening={view.opening}
            canSend={canSend} authLoading={authLoading}
            onLogin={() => rememberReturnTo('/character-chat/room' + viewToQuery(view) + (sp.has('draft') ? '&draft=' + encodeURIComponent(sp.get('draft') ?? '') : ''))}
            onAskLogin={question => {
              // 로그인하고 돌아오면 같은 방에서 이 질문을 바로 보낸다(autoQ).
              const draft = saveTalkDraft(question);
              if (!draft) return window.alert('질문을 전달하려면 브라우저의 사이트 저장 공간을 허용해 주세요.');
              rememberReturnTo('/character-chat/room' + viewToQuery({ ...view, q: undefined }) + '&draft=' + draft);
              router.push('/login');
            }}
            autoQ={view.ask ?? (view.q !== undefined ? scriptOf(view.editor).replies[view.q] : undefined)}
            firstQuestion={story && view.via === 'story' ? perspectivesOf(story).find(p => p.editor === view.editor)?.question : undefined}
            msgs={pending[roomKey]?.msgs ?? past?.msgs ?? []} busy={!!pending[roomKey]}
            draft={drafts[roomKey]?.text ?? ''} onDraft={text => changeDraft(view.id, view.editor, text)}
            onSend={(text, source) => sendQuestion(view.id, story, view.editor, text, source)}
            onCancel={() => inFlight.current.get(roomKey)?.abort()}
            situation={story ? situation : null} onSituation={setSituation}
            onBack={() => view.from === 'home' ? router.replace(HOME_EDITORS) : goBack(story && view.via === 'story' ? { v: 'story', id: story.id } : view.via === 'char' ? { v: 'char', editor: view.editor } : { v: 'hub' })}
            onTopic={story ? () => setView({ v: 'story', id: story.id }) : undefined}
            onSwitch={editor => {
              if (lifeRoom && !drafts[convoKey(view.id, editor)] && !convos[convoKey(view.id, editor)] && !pending[convoKey(view.id, editor)]) {
                const text = drafts[roomKey]?.text || (pending[roomKey] ?? past)?.msgs.findLast(m => m.role === 'user')?.text;
                if (text) changeDraft(view.id, editor, text);
              }
              setView({ v: 'room', id: view.id, editor, via: view.via, from: view.from, pick: pickOf(editor, view.id) });
            }} />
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
  roomId: string;
  story?: ChatStory;
  editorId: string;
  opening?: string;
  autoQ?: string;
  firstQuestion?: string;
  canSend: boolean;
  authLoading: boolean;
  onLogin: () => void;
  /** 로그인하지 않고 추천 질문을 눌렀을 때. */
  onAskLogin: (question: string) => void;
  msgs: Msg[];
  busy: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onSend: (question: string, source: QuestionSource) => void;
  onCancel: () => void;
  situation: string | null;
  onSituation: (value: string | null) => void;
  onBack: () => void;
  onTopic?: () => void;
  onSwitch: (id: string) => void;
}

function Room({ autoQ, firstQuestion, canSend, authLoading, onLogin, onAskLogin, roomId, story, editorId, opening, msgs, busy, draft, onDraft, onSend, onCancel,
  situation, onSituation, onBack, onTopic, onSwitch }: RoomProps) {
  const ed = edOf(editorId);
  const sc = scriptOf(editorId);
  const { limit } = questionContext(story?.headline ?? '', ed?.nickname ?? '에디터', sc.focus, situation, !story);
  // 기사로 답할 수 있는 질문 세 개를 먼저 쓴다. 저장해 둔 옛 기사에는 없어서 에디터의 기본 질문을 쓴다.
  const suggestions = story?.questions?.length === 3 ? story.questions : firstQuestion ? [firstQuestion, ...sc.replies.slice(0, 2)] : sc.replies;
  const [sug, setSug] = useState(!msgs.length && !autoQ && !draft);
  const [panel, setPanel] = useState<'editor' | 'situation' | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (!canSend || !autoQ || started.current) return;
    started.current = true;
    if (busy || msgs.some(m => m.role === 'user' && m.text === autoQ)) return;
    if (characterCount(autoQ.trim()) > limit) {
      if (!draft) onDraft(autoQ);
      return;
    }
    onSend(autoQ, 'suggested');
  }, [autoQ, busy, canSend, draft, limit, msgs, onDraft, onSend]);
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
    if (!canSend || busy) return;
    follow.current = true;
    setSug(false);
    setPanel(null);
    onSend(question, source);
  };
  const label = (
    <span className="cc-name"><Face id={editorId} size={28} /><em>{editorFullName(ed)}</em></span>
  );
  const byline = <><Face id={editorId} size={34} /><span><b>{editorFullName(ed)} <i className="cc-ai">AI 에디터</i></b><small>{story?.headline ?? LIFE_TITLE}</small></span></>;
  return (
    <div className="cc-room">
      <header className="cc-top cc-room-top">
        <button className="cc-back" onClick={onBack} aria-label="뒤로">‹</button>
        {onTopic ? <button className="cc-who" onClick={onTopic} aria-label="이 사안 소개 보기">{byline}</button>
          : <div className="cc-who">{byline}</div>}
        <button className="cc-alternate" aria-expanded={panel === 'editor'} onClick={() => setPanel(panel === 'editor' ? null : 'editor')}>에디터 변경</button>
        <LensHomeLink />
      </header>
      {panel === 'editor' && <div className="cc-switch">{OPEN_CAST.filter((e) => e.id !== editorId).map((e) => <button key={e.id} onClick={() => onSwitch(e.id)} aria-label={josa(editorName(e), '와/과') + ' 이야기하기'}><Face id={e.id} size={38} /><small>{editorFullName(e)}</small></button>)}</div>}
      <div className="cc-stage" ref={timeline} onScroll={e => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 24;
      }}>
        {story && <div className="cc-scene">
          <b>{story.category || '대화 중인 기사'}</b>
          <button onClick={onTopic}>{story.headline} ↗</button>
          {story.deck && story.deck !== story.headline && <span>{story.deck}</span>}
        </div>}
        {(story || !msgs.length) && <div className="cc-msg cc-ed">
          {label}{story && opening && <small className="cc-picked">제가 고른 문장이에요</small>}<p>{story ? opening ?? sc.hello
            : '어떤 일이 궁금하세요? 아는 것부터 함께 짚어볼게요.'}</p>
        </div>}
        {msgs.map((m, i) => m.role === 'user' ? (
          <div key={i} className="cc-msg cc-me"><p>{m.text}</p></div>
        ) : (
          <div key={i} className="cc-msg cc-ed">{label}<p><Marked text={m.text} /></p>
            {m.notice && m.notice !== '로그인 필요' && <small>{m.notice}</small>}
            {i === msgs.length - 1 && msgs[i-1]?.role === 'user' && (m.failure || m.notice === '로그인 필요') && (
              <div className="cc-retry">
                {(m.failure === 'login' || m.notice === '로그인 필요') && (
                  <Link href="/login" onClick={() => rememberReturnTo('/character-chat/room' + viewToQuery({ v: 'room', id: roomId, editor: editorId }))}>로그인하고 돌아오기</Link>
                )}
                {canSend && (characterCount(msgs[i-1].text) <= limit
                  ? <button disabled={busy} onClick={() => send(msgs[i-1].text, 'retry')}>다시 보내기</button>
                  : <button disabled={!!draft.trim()} onClick={() => onDraft(msgs[i-1].text)}>질문 줄여서 보내기</button>)}
              </div>
            )}
            {m.evidence && m.evidence.length > 0 && <ul className="cc-ev" aria-label="관련 기사">
              <li className="cc-ev-title" aria-hidden>관련 기사</li>
              {m.evidence.slice(0, story ? 4 : 2).map((e, j) => (
                <li key={j}>{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer">{e.title}</a> : e.title}
                  {e.date && !story && <small> · {e.date}</small>}
                </li>
              ))}
            </ul>}
          </div>
        ))}
        {busy && <div className="cc-msg cc-ed">
          {label}<p className="cc-dots" role="status">지면을 넘겨 보는 중…</p>
          <button className="cc-cancel-reply" onClick={onCancel}>기다리기 중단</button>
        </div>}
      </div>
      {canSend ? <footer className="cc-input">
        {story && <div className="cc-tools">
          <button aria-expanded={panel === 'situation'} onClick={() => { setPanel(panel === 'situation' ? null : 'situation'); setSug(false); }}>{situation ?? '+ 내 상황 설정'}</button>
          <button aria-expanded={sug} onClick={() => { setPanel(null); setSug(!sug); }}>추천 질문 {sug ? '−' : '+'}</button>
        </div>}
        {story && panel === 'situation' && <div className="cc-sit">
          <button onClick={() => { onSituation(null); setPanel(null); }}>설정 안 함</button>
          {SITUATIONS.map((s) => <button key={s.id} aria-pressed={situation === s.label} onClick={() => { onSituation(s.label); setPanel(null); }}>{s.label}</button>)}
        </div>}
        {story && sug && <div className="cc-sug">{suggestions.map((r) => <button key={r} disabled={busy} onClick={() => send(r, 'suggested')}>{r}</button>)}</div>}
        <QuestionForm name={editorName(ed)} text={draft} limit={limit} busy={busy} onChange={onDraft}
          onSubmit={question => send(question, 'typed')} />
        <p className="cc-notice">{AI_NOTE} 투자 판단을 대신하지 않아요.</p>
      </footer> : (
        <footer className="cc-input cc-login-footer">
          {authLoading ? <p role="status">로그인 상태 확인 중…</p> : <>
            {story && <div className="cc-sug">{suggestions.map(r => <button key={r} onClick={() => onAskLogin(r)}>{r}</button>)}</div>}
            <p>{draft ? '로그인 후 작성한 질문을 확인하고 보낼 수 있어요.' : '에디터에게 질문하려면 로그인해 주세요.'}</p>
            <Link href="/login" prefetch={false} onClick={onLogin}>로그인하고 대화하기</Link>
            <p className="cc-notice">{AI_NOTE}</p>
          </>}
        </footer>
      )}
    </div>
  );
}

function CharIntro({ liked, likeCount, chats, onLike, editorId, stories, topics, saved, onSave, onBack, onStart, onAsk, onTopic, onProfile }: { liked: boolean; likeCount: number; chats: number; onLike: () => void; editorId: string; stories: ChatStory[]; topics: EditorTopics; saved: string[]; onSave: (id: string) => void; onBack: () => void; onStart: (storyId: string) => void; onAsk: (storyId: string, qIdx: number) => void; onTopic: (storyId: string) => void; onProfile: (id: string) => void }) {
  const e = edOf(editorId);
  const sc = scriptOf(editorId);
  const pe = personaOf(editorId);
  if (!e) return null;
  const t = topics[editorId];
  const st = t ? stories.find((x) => x.id === t.storyId) : undefined;
  const por = portraitOf(editorId);
  const current = st ?? stories[0];
  const startId = current?.id;
  const bubble = (text: string) => <div className="cc-msg cc-ed cc-ci-b"><span className="cc-name"><Face id={editorId} size={28} /><em>{editorFullName(e)}</em></span><p>{text}</p></div>;
  return (
    <div className="cc-ci">
      <div className="cc-ci-hero" style={{ background: e.tone.bg }}>
        <EditorPortrait editorId={editorId} large className={por ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={por ?? e.image} />
        <button className="cc-back cc-float" onClick={onBack} aria-label="뒤로">‹</button>
        <LensHomeLink />
        <div className="cc-ci-say">
          {/* 음성이 있으면 음성이 읽는 대본(intro)을 그대로 보여 준다 — 듣는 말과 보이는 말이 같도록. */}
          <p>{e.voice && e.voiceText ? e.voiceText.split('\n\n').map((t) => <span key={t} style={{ display: 'block' }}>{t}</span>) : pe.greet}</p>
          <Greeting key={e.id} editor={e} />
        </div>
      </div>
      <div className="cc-ci-body">
        <div className="cc-ci-head">
          <div><h1>{editorFullName(e)} <i className="cc-ai">AI 에디터</i></h1><span>{e.role}</span><span className="cc-ai-note">{AI_NOTE}</span></div>
          <button className="cc-heart" aria-label={e.nickname + ' 좋아요'} aria-pressed={liked} onClick={onLike}>{liked ? '♥' : '♡'}{likeCount > 0 ? ` ${compact(likeCount)}` : ''}</button>
        </div>
        {(e.guide || chats > 0) && <div className="cc-tags cc-ci-traits">
          {e.guide && pe.traits.map(x => <span key={x}>{x}</span>)}
          {chats > 0 && <span>{compact(chats)}번의 대화</span>}
        </div>}
        <EditorProfileNotes editorId={editorId} />
        {current && <button className="cc-ci-topic" onClick={() => onTopic(current.id)}><small>이 기사로 대화해요 · 자세히 보기 →</small><b>{current.headline}</b></button>}
        {startId && <>
          <h2 className="cc-ci-h">이 기사에 물어보기</h2>
          <div className="cc-ci-qs">{sc.replies.map((r, i) => <button key={r} onClick={() => onAsk(startId, i)}>{r}</button>)}</div>
        </>}
        {e.guide && <div className="cc-ci-talk">
          {bubble(pe.intro)}
          {bubble(pe.likes)}
        </div>}
        <OtherEditorProfiles editorId={editorId} onSelect={onProfile} />
        {current && <div className="cc-cta">
          <button className="cc-go" onClick={() => onStart(current.id)}>{josa(editorName(e), '와/과')} 대화 시작하기</button>
          <button className="cc-save" aria-pressed={saved.includes(current.id)} onClick={() => onSave(current.id)} aria-label="저장">{saved.includes(current.id) ? '★' : '☆'}</button>
        </div>}
      </div>
    </div>
  );
}
