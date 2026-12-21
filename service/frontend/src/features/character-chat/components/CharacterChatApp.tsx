'use client';

import { josa } from '@/shared/lib/content/josa';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SITUATIONS } from '@ailens/domain';
import { CAST, OPEN_CAST, castOf } from '../lib/cast';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { authFetch, NotSignedInError } from '@/shared/lib/auth/authFetch';
import type { ChatStory, EditorTopics } from '../types';
import { scriptOf, portraitOf, hookOf, personaOf } from '../lib/editorScript';
import { CHARACTER_CHAT_CSS } from './characterChatCss';

// 캐릭터 챗 목적지 — 허브(오늘의 사안·에디터) → 사안 소개(캐스트) → 대화방. 구조는 캐릭터 챗 서비스의 일반적인 흐름을 따르되
// 대화의 재료는 오늘 지면이고 답은 기사 근거로만 한다. 말투 서버 지원 전 1단계라 질문 뒤에 에디터 시점 지시를 붙여 기존 챗으로 보낸다.
type View = { v: 'hub' } | { v: 'char'; editor: string } | { v: 'story'; id: string } | { v: 'room'; id: string; editor: string; opening?: string; via?: 'story' | 'char'; q?: number; ask?: string };
interface Ev { title: string; date?: string; link?: string }
interface Msg { role: 'user' | 'editor'; text: string; evidence?: Ev[]; notice?: string }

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
const SAVED = 'cc-saved';
const CONVOS = 'cc-convos';
const LIKES = 'cc-likes';
/** 서버가 집계한 에디터별 수치(좋아요·대화 수). 집계 API가 붙기 전에는 비어 있고, 값이 0이면 화면에 표시하지 않는다(지어낸 숫자를 보이지 않는다). */
export type EditorStats = Record<string, { likes?: number; chats?: number }>;
/** 숫자가 너무 작으면 오히려 썰렁해 보이므로 이 값 이상일 때만 보여 준다. */
const MIN_SHOW = 10;
const compact = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}천` : String(n));
interface Convo { storyId: string; editor: string; at: number; msgs: Msg[] }
const convoKey = (storyId: string, editor: string) => `${storyId}::${editor}`;
const loadConvos = (): Record<string, Convo> => {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(CONVOS) ?? '{}') as Record<string, Convo>; } catch { return {}; }
};
const NAV_ITEMS = [
  ['home', '홈', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  ['chats', '대화', 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'],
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
        history: hist.slice(-6).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
        // 이 방의 사안 — 서버가 그 원문을 근거 1순위로 고정하고 출처 카드도 맨 앞에 둔다(검색이 무관 기사를 끌어오지 않게).
        story_id: story.id,
        story_title: story.headline,
      }),
    });
    if (res.status === 401) return { role: 'editor', text: '로그인이 풀렸어요. 다시 로그인하시면 이어서 답해 드려요.', notice: '로그인 필요' };
    if (res.status === 429) return { role: 'editor', text: '지금 요청이 몰려 있어요. 잠시 뒤 다시 물어봐 주세요.' };
    if (!res.ok) return { role: 'editor', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    const d = (await res.json()) as { text?: string; evidence?: Ev[]; notice?: string };
    if (typeof d.text !== 'string') return { role: 'editor', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    return { role: 'editor', text: d.text, evidence: d.evidence, notice: d.notice };
  } catch (e) {
    const login = e instanceof NotSignedInError;
    return { role: 'editor', text: login ? '로그인하시면 에디터와 대화할 수 있어요.' : '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.', notice: login ? '로그인 필요' : undefined };
  }
}

function Face({ id, size }: { id: string; size: number }) {
  const e = edOf(id);
  if (!e) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={portraitOf(id) ?? e.image} alt="" width={size} height={size} draggable={false} className="cc-face" style={{ width: size, height: size, background: e.tone.bg }} />;
}

export function CharacterChatApp({ stories, topics, stats = {} }: { stories: ChatStory[]; topics: EditorTopics; stats?: EditorStats }) {
  const sp = useSearchParams();
  const view = ((): View => {
    const v = sp.get('v'), e = sp.get('e') ?? '';
    const hasEd = OPEN_CAST.some((x) => x.id === e);
    // 홈 질문창에서 넘어온 자유 질문(t) — 사안을 따로 고르지 않았으면 그 캐릭터의 오늘 사안(없으면 맨 앞 사안)으로 연다.
    const free = (sp.get('t') ?? '').trim().slice(0, 200);
    const s = sp.get('s') ?? (free && hasEd ? (topics[e]?.storyId ?? stories[0]?.id ?? '') : '');
    const hasStory = stories.some((x) => x.id === s);
    if (v === 'char' && hasEd) return { v: 'char', editor: e };
    if (v === 'story' && hasStory) return { v: 'story', id: s };
    if (v === 'room' && hasStory && hasEd) {
      const via = sp.get('via') === 'story' ? 'story' : sp.get('via') === 'char' ? 'char' : undefined;
      const t = topics[e];
      const qn = Number(sp.get('q'));
      return { v: 'room', id: s, editor: e, via, q: sp.get('q') !== null && qn >= 0 && qn < 3 ? qn : undefined, ask: free || undefined, opening: sp.get('o') && t?.storyId === s ? t.line : undefined };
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
  const [who, setWho] = useState<string | null>(null);
  // 저장 표시는 사안 소개 화면에서만 쓰므로(서버 렌더에는 안 나옴) 처음부터 저장소 값을 읽어도 하이드레이션이 어긋나지 않는다.
  const [saved, setSaved] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try { return JSON.parse(localStorage.getItem(SAVED) ?? '[]') as string[]; } catch { return []; }
  });
  const [likes, setLikes] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try { return JSON.parse(localStorage.getItem(LIKES) ?? '[]') as string[]; } catch { return []; }
  });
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
  const [convos, setConvos] = useState<Record<string, Convo>>(loadConvos);
  const saveConvo = (storyId: string, editor: string, msgs: Msg[]) => {
    const next = { ...convos, [convoKey(storyId, editor)]: { storyId, editor, at: Date.now(), msgs } };
    setConvos(next);
    try { localStorage.setItem(CONVOS, JSON.stringify(next)); } catch { /* 무시 */ }
  };
  const [situation, setSituation] = useState<string | null>(null);
  const toggleSave = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(SAVED, JSON.stringify(next)); } catch { /* 무시 */ }
  };
  const story = view.v === 'story' || view.v === 'room' ? stories.find((s) => s.id === view.id) : undefined;

  return (
    <div className="cc">
      <style>{CHARACTER_CHAT_CSS}</style>
      <div className={`cc-col${view.v === 'hub' || view.v === 'char' ? ' cc-wide' : ''}`}>
        {view.v === 'hub' && (
          <>
            <header className="cc-brand">
              <Link href="/" className="cc-logo" aria-label="LENS 홈으로">LENS</Link>
              <nav className="cc-nav" aria-label="캐릭터 챗 메뉴">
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
            {nav === 'home' && (
              <>
                <h1 className="cc-title">누구와 이야기할래요?</h1>
                <div className="cc-chips" role="tablist" aria-label="에디터별로 보기">
                  <button role="tab" aria-selected={who === null} onClick={() => setWho(null)}>전체</button>
                  {OPEN_CAST.map((e) => (
                    <button key={e.id} role="tab" aria-selected={who === e.id} onClick={() => setWho(who === e.id ? null : e.id)}>
                      <Face id={e.id} size={32} /><span className="cc-cn">{e.nickname}</span>
                    </button>
                  ))}
                </div>
                <ul className="cc-grid">
                  {[...CAST].sort((x, y) => (Number(!!topics[y.id]) - Number(!!topics[x.id])) || (Number(!!x.guide) - Number(!!y.guide))).sort((x, y) => Number(!!x.soon) - Number(!!y.soon)).filter((e) => who === null || e.id === who).map((e, idx) => {
                    const t = topics[e.id];
                    const st = t ? stories.find((x) => x.id === t.storyId) : undefined;
                    const por = portraitOf(e.id);
                    if (e.soon) return (
                      <li key={e.id} className="cc-pli cc-soon" style={{ ['--ac' as string]: e.tone.fg, animationDelay: `${idx * 60}ms` }}>
                        <div className="cc-poster cc-poster-off" style={{ background: e.tone.bg }} aria-disabled="true">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img className="cc-p-img" src={por ?? e.image} alt="" draggable={false} />
                          <span className="cc-soon-tag">COMING SOON</span>
                          <span className="cc-p-bot"><b className="cc-hook">{e.nickname}</b><span className="cc-p-line">곧 만나요</span></span>
                        </div>
                      </li>
                    );
                    return (
                      <li key={e.id} className={`cc-pli${idx === 0 && who === null && topics[e.id] ? ' cc-feat' : ''}`} style={{ ['--ac' as string]: e.tone.fg, animationDelay: `${idx * 60}ms` }}>
                        <button className={`cc-poster${st ? '' : ' cc-poster-off'}`} style={{ background: e.tone.bg }} onClick={() => setView({ v: 'char', editor: e.id })}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img className={por ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={por ?? e.image} alt="" draggable={false} />
                          <span className="cc-p-bot">
                            <b className="cc-hook">{st ? hookOf(e.id) : '오늘은 쉬어요'}</b>
                            <span className="cc-p-line">{st ? st.headline : `오늘 지면에 ${e.nickname}의 분야 소식이 없어요`}</span>
                            <span className="cc-p-tags">{st ? `#${st.category || '오늘의사안'} #${e.nickname} #기사근거` : `#${e.nickname} #오늘은쉬어요`}</span>
                            {(shownLikes(e.id) > 0 || shownChats(e.id) > 0) && <span className="cc-p-stat">{shownChats(e.id) > 0 && <>💬 {compact(shownChats(e.id))}</>}{shownLikes(e.id) > 0 && <> ♥ {compact(shownLikes(e.id))}</>}</span>}
                          </span>
                        </button>
                        <button className="cc-like" aria-pressed={likes.includes(e.id)} aria-label={`${e.nickname} 좋아요`} onClick={() => toggleLike(e.id)}>{likes.includes(e.id) ? '♥' : '♡'}</button>
                      </li>
                    );
                  })}
                </ul>
                              </>
            )}
            {nav === 'chats' && (
              Object.keys(convos).length === 0 ? <p className="cc-empty">아직 나눈 대화가 없어요. 홈에서 에디터를 골라 이야기를 시작해 보세요.</p> : (
                <ul className="cc-list">
                  {Object.values(convos).sort((x, y) => y.at - x.at).map((c) => {
                    const st = stories.find((x) => x.id === c.storyId);
                    const last = c.msgs[c.msgs.length - 1];
                    if (!st) return null;
                    return (
                      <li key={convoKey(c.storyId, c.editor)}>
                        <button className="cc-card cc-ed" onClick={() => setView({ v: 'room', id: c.storyId, editor: c.editor })}>
                          <Face id={c.editor} size={56} />
                          <span className="cc-card-tx"><b>{edOf(c.editor)?.nickname} <small>{st.headline}</small></b><span className="cc-deck">{last?.text ?? ''}</span></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )
            )}
            {nav === 'saved' && (
              saved.length === 0 ? <p className="cc-empty">저장한 이야기가 없어요. 사안 소개 화면의 별을 눌러 담아 보세요.</p> : (
                <ul className="cc-list">
                  {stories.filter((x) => saved.includes(x.id)).map((x) => (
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
            <div className={`cc-hero cc-hero-char${portraitOf(story.mainEditor) ? '' : ' cc-hero-sm'}`} style={{ background: edOf(story.mainEditor)?.tone.bg }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={portraitOf(story.mainEditor) ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={portraitOf(story.mainEditor) ?? edOf(story.mainEditor)?.image} alt="" draggable={false} />
              <button className="cc-back cc-float" onClick={() => goBack({ v: 'hub' })} aria-label="뒤로">‹</button>
              <span className="cc-hero-tag">{edOf(story.mainEditor)?.nickname} · {edOf(story.mainEditor)?.role}</span>
            </div>
            <section className="cc-sheet">
              <div className="cc-sheet-row">
                <h1>{story.headline}</h1>
                {story.photo && <span className="cc-sheet-photo" style={{ backgroundImage: `url(${story.photo})` }} aria-hidden />}
              </div>
              <p className="cc-deck">{story.deck}</p>
              <div className="cc-tags"><span>#{story.category || '오늘의사안'}</span><span>#4가지시선</span><span>#기사근거</span></div>
            </section>
            <h2 className="cc-h">상세 정보</h2>
            <StoryBullets bullets={story.bullets} />
            <h2 className="cc-h">메인 에디터</h2>
            <button className="cc-cast" onClick={() => setView({ v: 'room', id: story.id, editor: story.mainEditor, via: 'story' })}>
              <Face id={story.mainEditor} size={48} /><span><b>{edOf(story.mainEditor)?.nickname}</b><small>{scriptOf(story.mainEditor).hello}</small></span>
            </button>
            <h2 className="cc-h">다른 에디터</h2>
            <div className="cc-casts">
              {OPEN_CAST.filter((e) => e.id !== story.mainEditor).map((e) => (
                <button key={e.id} className="cc-cast" onClick={() => setView({ v: 'room', id: story.id, editor: e.id, via: 'story' })}>
                  <Face id={e.id} size={44} /><span><b>{e.nickname}</b><small>{e.role}</small></span>
                </button>
              ))}
            </div>
            <div className="cc-cta">
              <button className="cc-go" onClick={() => setView({ v: 'room', id: story.id, editor: story.mainEditor, via: 'story' })}>대화 시작하기</button>
              <button className="cc-save" aria-pressed={saved.includes(story.id)} onClick={() => toggleSave(story.id)} aria-label="저장">{saved.includes(story.id) ? '★' : '☆'}</button>
            </div>
          </>
        )}

        {view.v === 'room' && story && <Room autoQ={view.ask ?? (view.q !== undefined ? scriptOf(view.editor).replies[view.q] : undefined)} onChat={() => markChat(view.editor)} key={`${story.id}:${view.editor}`} story={story} editorId={view.editor} opening={view.opening} initial={convos[convoKey(story.id, view.editor)]?.msgs ?? []} onSave={(m) => saveConvo(story.id, view.editor, m)} situation={situation} onSituation={setSituation} onBack={() => goBack(view.via === 'story' ? { v: 'story', id: story.id } : view.via === 'char' ? { v: 'char', editor: view.editor } : { v: 'hub' })} onTopic={() => setView({ v: 'story', id: story.id })} onSwitch={(editor) => setView({ v: 'room', id: story.id, editor, via: view.via })} />}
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

function Room({ autoQ, onChat, story, editorId, opening, initial, onSave, situation, onSituation, onBack, onTopic, onSwitch }: { autoQ?: string; onChat: () => void; story: ChatStory; editorId: string; opening?: string; initial: Msg[]; onSave: (m: Msg[]) => void; situation: string | null; onSituation: (s: string | null) => void; onBack: () => void; onTopic: () => void; onSwitch: (id: string) => void }) {
  const ed = edOf(editorId);
  const sc = scriptOf(editorId);
  // 소개 화면의 예시 질문으로 들어왔고 아직 같은 질문을 보낸 적이 없으면, 들어오자마자 그 질문을 보낸다.
  const fresh = !!autoQ && !initial.some((m) => m.role === 'user' && m.text === autoQ);
  const [msgs, setMsgs] = useState<Msg[]>(fresh ? [...initial, { role: 'user', text: autoQ as string }] : initial);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(fresh);
  const [sug, setSug] = useState(initial.length === 0 && !fresh);
  const started = useRef(false);
  useEffect(() => {
    if (!fresh || started.current) return;
    started.current = true;
    onChat();
    void ask(story, editorId, situation, autoQ as string, initial).then((r) => {
      const done: Msg[] = [...initial, { role: 'user', text: autoQ as string }, r];
      setMsgs(done); setBusy(false); onSave(done);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pOpen, setPOpen] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs, busy]);
  if (!ed) return null;
  const send = async (q: string) => {
    const t = q.trim().slice(0, 300);
    if (!t || busy) return;
    if (!msgs.some((m) => m.role === 'user')) onChat();
    const next: Msg[] = [...msgs, { role: 'user', text: t }];
    setMsgs(next); setText(''); setBusy(true); setSug(false);
    const r = await ask(story, editorId, situation, t, msgs);
    const done = [...next, r];
    setMsgs(done); setBusy(false); onSave(done);
  };
  const label = (
    <span className="cc-name"><Face id={editorId} size={28} /><em>{ed.nickname}</em></span>
  );
  return (
    <div className="cc-room">
      <header className="cc-top cc-room-top">
        <button className="cc-back" onClick={onBack} aria-label="뒤로">‹</button>
        <button className="cc-who" onClick={onTopic} aria-label="이 사안 소개 보기"><Face id={editorId} size={34} /><span><b>{ed.nickname}</b><small>{story.headline}</small></span></button>
        <span />
      </header>
      <div className="cc-stage">
        <div className="cc-scene">
          <b>오늘의 사안</b>
          <span>{story.deck || story.headline}</span>
          <em>{sc.action}</em>
        </div>
        <div className="cc-msg cc-ed">{label}<p>{opening ? `지금 이 얘기를 하고 있었어요. ${opening}` : sc.hello}</p></div>
        {msgs.map((m, i) => m.role === 'user' ? (
          <div key={i} className="cc-msg cc-me"><p>{m.text}</p></div>
        ) : (
          <div key={i} className="cc-msg cc-ed">{label}<p>{m.text}</p>
            {m.notice && <small>{m.notice}</small>}
            {m.evidence && m.evidence.length > 0 && <ul className="cc-ev">{m.evidence.slice(0, 4).map((e, j) => <li key={j}>{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer">{e.title}</a> : e.title}</li>)}</ul>}
          </div>
        ))}
        {busy && <div className="cc-msg cc-ed">{label}<p className="cc-dots">지면을 넘겨 보는 중…</p></div>}
        <section className="cc-persona">
          <h3>나의 상황</h3>
          {situation ? <p>{situation} <button onClick={() => onSituation(null)}>바꾸기</button></p> : <>
            <p>아직 나의 상황이 없어요. 알려 주시면 그에 맞춰 답해요.</p>
            <button className="cc-set" onClick={() => setPOpen(!pOpen)}>+ 나의 상황 정하기</button>
            {pOpen && <div className="cc-sit">{SITUATIONS.map((s) => <button key={s.id} onClick={() => { onSituation(s.label); setPOpen(false); }}>{s.label}</button>)}</div>}
          </>}
          <h3>다른 에디터와 이야기하기</h3>
          <div className="cc-switch">{OPEN_CAST.filter((e) => e.id !== editorId).map((e) => <button key={e.id} onClick={() => onSwitch(e.id)} aria-label={`${josa(e.nickname, '와/과')} 이야기하기`}><Face id={e.id} size={38} /><small>{e.nickname}</small></button>)}</div>
        </section>
        <div ref={end} />
      </div>
      <footer className="cc-input">
        <p className="cc-notice">AI 에디터와의 대화예요 · 기사 근거로만 답하고, 투자 판단은 대신하지 않아요</p>
        {sug && <div className="cc-sug">{sc.replies.map((r) => <button key={r} onClick={() => send(r)}>{r}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); void send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="질문을 입력하세요" aria-label="질문 입력" />
          <button type="button" className="cc-rec" onClick={() => setSug(!sug)}>추천 질문</button>
          <button type="submit" className="cc-send" disabled={busy || !text.trim()} aria-label="보내기">↑</button>
        </form>
      </footer>
    </div>
  );
}

function CharIntro({ liked, likeCount, chats, onLike, editorId, stories, topics, saved, onSave, onBack, onStart, onAsk, onTopic }: { liked: boolean; likeCount: number; chats: number; onLike: () => void; editorId: string; stories: ChatStory[]; topics: EditorTopics; saved: string[]; onSave: (id: string) => void; onBack: () => void; onStart: (storyId: string, opening?: string) => void; onAsk: (storyId: string, qIdx: number, opening?: string) => void; onTopic: (storyId: string) => void }) {
  const e = edOf(editorId);
  const sc = scriptOf(editorId);
  const pe = personaOf(editorId);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  if (!e) return null;
  const t = topics[editorId];
  const st = t ? stories.find((x) => x.id === t.storyId) : undefined;
  const por = portraitOf(editorId);
  const startId = st?.id ?? stories[0]?.id;
  const voice = () => {
    if (!e.voice) return;
    if (!audio.current) { audio.current = new Audio(e.voice); audio.current.onended = () => setPlaying(false); }
    if (playing) { audio.current.pause(); setPlaying(false); } else { void audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); }
  };
  const bubble = (text: string) => <div className="cc-msg cc-ed cc-ci-b"><span className="cc-name"><Face id={editorId} size={28} /><em>{e.nickname}</em></span><p>{text}</p></div>;
  return (
    <div className="cc-ci">
      <div className="cc-ci-hero" style={{ background: e.tone.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={por ? 'cc-p-img' : 'cc-p-img cc-p-small'} src={por ?? e.image} alt="" draggable={false} />
        <button className="cc-back cc-float" onClick={onBack} aria-label="뒤로">‹</button>
        <div className="cc-ci-say">
          {/* 음성이 있으면 음성이 읽는 대본(intro)을 그대로 보여 준다 — 듣는 말과 보이는 말이 같도록. */}
          <p>{e.voice && e.voiceText ? e.voiceText.split('\n\n').map((t) => <span key={t} style={{ display: 'block' }}>{t}</span>) : pe.greet}</p>
          {e.voice && <button className="cc-ci-voice" onClick={voice}>{playing ? '■ 멈추기' : '▶ 인사 듣기'}</button>}
        </div>
      </div>
      <div className="cc-ci-body">
        <div className="cc-ci-head">
          <div><h1>{e.nickname}</h1><span>{e.role}</span></div>
          <button className="cc-heart" aria-pressed={liked} onClick={onLike}>{liked ? '♥' : '♡'}{likeCount > 0 ? ` ${compact(likeCount)}` : ''}</button>
        </div>
        <div className="cc-tags cc-ci-traits">{pe.traits.map((x) => <span key={x}>{x}</span>)}{chats > 0 && <span>💬 {compact(chats)}명이 대화했어요</span>}</div>
        <h2 className="cc-ci-h">바로 물어보기</h2>
        <div className="cc-ci-qs">{sc.replies.map((r, i) => <button key={r} disabled={!startId} onClick={() => startId && onAsk(startId, i, t?.line)}>{r}</button>)}</div>
        <div className="cc-ci-talk">
          {bubble(pe.intro)}
          {bubble(pe.likes)}
          {st && t && (<>
            {bubble('오늘은 이 얘기가 눈에 띄었어요.')}
            <button className="cc-ci-topic" onClick={() => onTopic(st.id)}><b>{st.headline}</b><small>사안 자세히 보기 →</small></button>
          </>)}
          {!st && bubble(`오늘은 제 분야 소식이 없어서 쉬는 날이에요. 다른 사안으로도 이야기할 수 있어요.`)}
        </div>
      </div>
      <div className="cc-cta">
        <button className="cc-go" disabled={!startId} onClick={() => startId && onStart(startId, t?.line)}>{josa(e.nickname, '와/과')} 대화 시작하기</button>
        {st && <button className="cc-save" aria-pressed={saved.includes(st.id)} onClick={() => onSave(st.id)} aria-label="저장">{saved.includes(st.id) ? '★' : '☆'}</button>}
      </div>
    </div>
  );
}
