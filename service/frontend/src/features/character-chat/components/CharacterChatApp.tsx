'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { EDITORS, SITUATIONS } from '@ailens/domain';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { authFetch, NotSignedInError } from '@/shared/lib/auth/authFetch';
import type { ChatStory, EditorTopics } from '../types';
import { scriptOf } from '../lib/editorScript';
import { CHARACTER_CHAT_CSS } from './characterChatCss';

// 캐릭터 챗 목적지 — 허브(오늘의 사안·에디터) → 사안 소개(캐스트) → 대화방. 구조는 캐릭터 챗 서비스의 일반적인 흐름을 따르되
// 대화의 재료는 오늘 지면이고 답은 기사 근거로만 한다. 말투 서버 지원 전 1단계라 질문 뒤에 에디터 시점 지시를 붙여 기존 챗으로 보낸다.
type View = { v: 'hub' } | { v: 'story'; id: string } | { v: 'room'; id: string; editor: string; opening?: string };
interface Ev { title: string; date?: string; link?: string }
interface Msg { role: 'user' | 'editor'; text: string; evidence?: Ev[]; notice?: string }

const edOf = (id: string) => EDITORS.find((e) => e.id === id);
const SAVED = 'cc-saved';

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
  return <img src={e.image} alt="" width={size} height={size} draggable={false} className="cc-face" style={{ width: size, height: size, background: e.tone.bg }} />;
}

export function CharacterChatApp({ stories, topics }: { stories: ChatStory[]; topics: EditorTopics }) {
  const [view, setView] = useState<View>({ v: 'hub' });
  const [nav, setNav] = useState<'home' | 'editor' | 'saved'>('home');
  const [who, setWho] = useState<string | null>(null);
  // 저장 표시는 사안 소개 화면에서만 쓰므로(서버 렌더에는 안 나옴) 처음부터 저장소 값을 읽어도 하이드레이션이 어긋나지 않는다.
  const [saved, setSaved] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try { return JSON.parse(localStorage.getItem(SAVED) ?? '[]') as string[]; } catch { return []; }
  });
  const [situation, setSituation] = useState<string | null>(null);
  const toggleSave = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(SAVED, JSON.stringify(next)); } catch { /* 무시 */ }
  };
  // 홈 포스터 카드 — 사안마다 맡은 에디터(오늘 고른 주제의 주인, 없으면 분야 메인 에디터)와 그가 꺼내는 한 줄.
  const cards = stories.map((st) => {
    const owner = Object.entries(topics).find(([, t]) => t.storyId === st.id);
    return { story: st, editor: owner?.[0] ?? st.mainEditor, line: owner?.[1].line ?? st.deck };
  });
  const story = view.v !== 'hub' ? stories.find((s) => s.id === view.id) : undefined;

  return (
    <div className="cc">
      <style>{CHARACTER_CHAT_CSS}</style>
      <div className="cc-col">
        {view.v === 'hub' && (
          <>
            <header className="cc-brand">
              <Link href="/" className="cc-logo" aria-label="LENS 홈으로">LENS <em>캐릭터 챗</em></Link>
              <Link href="/my-lens" className="cc-mine" aria-label="나의 LENS">나의 LENS</Link>
            </header>
            {nav === 'home' && (
              <>
                <h1 className="cc-title">오늘 에디터들이 고른 이야기</h1>
                <div className="cc-chips" role="tablist" aria-label="에디터별로 보기">
                  <button role="tab" aria-selected={who === null} onClick={() => setWho(null)}>전체</button>
                  {EDITORS.map((e) => (
                    <button key={e.id} role="tab" aria-selected={who === e.id} onClick={() => setWho(who === e.id ? null : e.id)}>
                      <Face id={e.id} size={26} />{e.nickname}
                    </button>
                  ))}
                </div>
                <ul className="cc-grid">
                  {cards.filter((c) => who === null || c.editor === who).map((c) => {
                    const ed = edOf(c.editor);
                    return (
                      <li key={c.story.id}>
                        <button className="cc-poster" onClick={() => setView({ v: 'story', id: c.story.id })} style={c.story.photo ? { backgroundImage: `url(${c.story.photo})` } : undefined}>
                          <span className="cc-p-top"><Face id={c.editor} size={30} /><em>{ed?.nickname}</em></span>
                          <span className="cc-p-bot">
                            <b>{c.story.headline}</b>
                            <span className="cc-p-line">{c.line}</span>
                            <span className="cc-p-tags">#{c.story.category || '오늘의사안'} #{ed?.nickname}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {who !== null && !cards.some((c) => c.editor === who) && <p className="cc-empty">오늘은 {edOf(who)?.nickname}가 고른 이야기가 없어요. 다른 에디터를 눌러 보세요.</p>}
              </>
            )}
            {nav === 'editor' && (
              <ul className="cc-list">
                {EDITORS.map((e) => {
                  const t = topics[e.id];
                  const st = t ? stories.find((x) => x.id === t.storyId) : undefined;
                  if (!t || !st) {
                    // 오늘 이 에디터의 분야 사안이 없다 — 억지로 배정하지 않고 쉬는 상태로 보여 주되, 원하면 다른 사안으로 이야기할 수 있다.
                    const any = stories[0];
                    return (
                      <li key={e.id}>
                        <button className="cc-char cc-rest" disabled={!any} onClick={() => any && setView({ v: 'story', id: any.id })}>
                          <span className="cc-char-top"><Face id={e.id} size={64} /><span><b>{e.nickname}</b><small>{e.name}</small></span><i className="cc-live cc-live-off">오늘은 쉬어요</i></span>
                          <span className="cc-topic cc-topic-off">오늘 지면에 {e.nickname}의 분야 소식이 없어요</span>
                          <span className="cc-join">다른 사안으로 이야기해 볼까요? →</span>
                        </button>
                      </li>
                    );
                  }
                  return (
                    <li key={e.id}>
                      <button className="cc-char" onClick={() => setView({ v: 'room', id: st.id, editor: e.id, opening: t.line })}>
                        <span className="cc-char-top"><Face id={e.id} size={64} /><span><b>{e.nickname}</b><small>{e.name}</small></span><i className="cc-live">오늘 고른 주제</i></span>
                        <span className="cc-topic">{st.headline}</span>
                        <span className="cc-say" style={{ background: e.tone.bg, color: e.tone.fg }}>{t.line}</span>
                        <span className="cc-join">이 이야기에 끼기 →</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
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
            <nav className="cc-nav" aria-label="캐릭터 챗 메뉴">
              {([['home', '홈'], ['editor', '에디터'], ['saved', '저장']] as const).map(([k, l]) => (
                <button key={k} aria-current={nav === k ? 'page' : undefined} onClick={() => setNav(k)}>{l}</button>
              ))}
            </nav>
          </>
        )}

        {view.v === 'story' && story && (
          <>
            <div className="cc-hero" style={story.photo ? { backgroundImage: `url(${story.photo})` } : undefined}>
              <button className="cc-back cc-float" onClick={() => setView({ v: 'hub' })} aria-label="뒤로">‹</button>
            </div>
            <section className="cc-sheet">
              <h1>{story.headline}</h1>
              <p className="cc-deck">{story.deck}</p>
              <div className="cc-tags"><span>#{story.category || '오늘의사안'}</span><span>#4가지시선</span><span>#기사근거</span></div>
            </section>
            <h2 className="cc-h">상세 정보</h2>
            <StoryBullets bullets={story.bullets} />
            <h2 className="cc-h">메인 에디터</h2>
            <button className="cc-cast" onClick={() => setView({ v: 'room', id: story.id, editor: story.mainEditor })}>
              <Face id={story.mainEditor} size={48} /><span><b>{edOf(story.mainEditor)?.nickname}</b><small>{scriptOf(story.mainEditor).hello}</small></span>
            </button>
            <h2 className="cc-h">다른 에디터</h2>
            <div className="cc-casts">
              {EDITORS.filter((e) => e.id !== story.mainEditor).map((e) => (
                <button key={e.id} className="cc-cast" onClick={() => setView({ v: 'room', id: story.id, editor: e.id })}>
                  <Face id={e.id} size={44} /><span><b>{e.nickname}</b><small>{e.name}</small></span>
                </button>
              ))}
            </div>
            <div className="cc-cta">
              <button className="cc-go" onClick={() => setView({ v: 'room', id: story.id, editor: story.mainEditor })}>대화 시작하기</button>
              <button className="cc-save" aria-pressed={saved.includes(story.id)} onClick={() => toggleSave(story.id)} aria-label="저장">{saved.includes(story.id) ? '★' : '☆'}</button>
            </div>
          </>
        )}

        {view.v === 'room' && story && <Room story={story} editorId={view.editor} opening={view.opening} situation={situation} onSituation={setSituation} onBack={() => setView({ v: 'story', id: story.id })} onSwitch={(editor) => setView({ v: 'room', id: story.id, editor })} />}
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

function Room({ story, editorId, opening, situation, onSituation, onBack, onSwitch }: { story: ChatStory; editorId: string; opening?: string; situation: string | null; onSituation: (s: string | null) => void; onBack: () => void; onSwitch: (id: string) => void }) {
  const ed = edOf(editorId);
  const sc = scriptOf(editorId);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sug, setSug] = useState(true);
  const [pOpen, setPOpen] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs, busy]);
  if (!ed) return null;
  const send = async (q: string) => {
    const t = q.trim().slice(0, 300);
    if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', text: t }];
    setMsgs(next); setText(''); setBusy(true); setSug(false);
    const r = await ask(story, editorId, situation, t, msgs);
    setMsgs([...next, r]); setBusy(false);
  };
  const label = (
    <span className="cc-name"><Face id={editorId} size={28} /><em>{ed.nickname}</em></span>
  );
  return (
    <div className="cc-room">
      <header className="cc-top"><button className="cc-back" onClick={onBack} aria-label="뒤로">‹</button><b>{story.headline}</b><span /></header>
      <div className="cc-stage">
        <p className="cc-notice">이 대화는 AI 에디터와 나누는 대화예요. 기사에 있는 근거로만 답하고, 투자 판단은 대신하지 않아요.</p>
        <div className="cc-tip"><b>오늘의 사안</b><span>{story.deck || story.headline}</span></div>
        <p className="cc-act">{sc.action}</p>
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
          <div className="cc-switch">{EDITORS.filter((e) => e.id !== editorId).map((e) => <button key={e.id} onClick={() => onSwitch(e.id)} aria-label={`${e.nickname}와 이야기하기`}><Face id={e.id} size={38} /><small>{e.nickname}</small></button>)}</div>
        </section>
        <div ref={end} />
      </div>
      <footer className="cc-input">
        {sug && <div className="cc-sug">{sc.replies.map((r) => <button key={r} onClick={() => send(r)}>{r}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); void send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="질문을 입력하세요. 근거 기사와 함께 답해요." aria-label="질문 입력" />
          <button type="button" className="cc-rec" onClick={() => setSug(!sug)}>추천 질문</button>
          <button type="submit" className="cc-send" disabled={busy || !text.trim()} aria-label="보내기">↑</button>
        </form>
      </footer>
    </div>
  );
}
