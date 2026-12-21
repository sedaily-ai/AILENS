'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EDITORS } from '@ailens/domain';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { authFetch, NotSignedInError } from '@/shared/lib/auth/authFetch';
import type { DayTake, LensId } from '../../lib/paperLenses';

// 에디터와 대화 — 1단계. 말투 서버 지원 전이라 질문 뒤에 에디터 시점 지시를 붙여 기존 챗(/api/v2/lens-chat)으로 보낸다.
const HELLO: Record<LensId, string> = {
  mincheol: '안녕하세요, 분석가예요. 숫자부터 같이 볼게요.',
  haeun: '안녕하세요, 이야기꾼이에요. 사람들의 말에 귀 기울여 봐요.',
  junseo: '실용주의자예요. 달라지는 것만 콕 집어 드릴게요.',
  soyul: '공감러예요! 어려운 말은 쉽게 풀어 드릴게요.',
};
const CHIPS: Record<LensId, string[]> = {
  mincheol: ['이 숫자가 왜 중요해요?', '앞으로 어떻게 될까요?', '비교할 만한 수치가 있나요?'],
  haeun: ['이 사람은 왜 이렇게 말했을까요?', '당사자는 어떤 입장인가요?', '현장 분위기는 어때요?'],
  junseo: ['나한테 달라지는 게 뭐예요?', '언제부터 적용돼요?', '신청하거나 준비할 게 있나요?'],
  soyul: ['쉽게 풀어서 설명해 주세요', '오늘 뉴스를 한 줄로 정리해 주세요', '내 생활엔 무슨 영향이에요?'],
};
const FOCUS: Record<LensId, string> = {
  mincheol: '숫자와 전망 중심으로',
  haeun: '사람의 말과 입장 중심으로',
  junseo: '제도와 달라지는 점 중심으로',
  soyul: '쉬운 말로 생활에 닿게',
};
const MAX = 300;

interface Evidence { title: string; date?: string; link?: string }
interface Msg { role: 'user' | 'editor'; text: string; evidence?: Evidence[]; notice?: string }

async function ask(id: LensId, nickname: string, q: string, history: Msg[]): Promise<Msg> {
  try {
    const res = await authFetch(`${CMS_API_URL}/api/v2/lens-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `${q} (${nickname} 말투로, ${FOCUS[id]} 답해 주세요)`,
        history: history.slice(-6).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
      }),
    });
    if (res.status === 401) return { role: 'editor', text: '로그인이 풀렸어요. 다시 로그인하시면 이어서 답해 드려요.', notice: '로그인 필요' };
    if (res.status === 429) return { role: 'editor', text: '지금 요청이 몰려 있어요. 잠시 뒤 다시 물어봐 주세요.' };
    if (!res.ok) return { role: 'editor', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    const d = (await res.json()) as { text?: string; evidence?: Evidence[]; notice?: string };
    if (typeof d.text !== 'string') return { role: 'editor', text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
    return { role: 'editor', text: d.text, evidence: d.evidence, notice: d.notice };
  } catch (e) {
    return { role: 'editor', text: e instanceof NotSignedInError ? '로그인하시면 에디터와 대화할 수 있어요.' : '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.', notice: e instanceof NotSignedInError ? '로그인 필요' : undefined };
  }
}

export function EditorChat({ id, lines, hrefOf, onClose }: { id: LensId; lines: DayTake[]; hrefOf: (key: string) => string | null; onClose: () => void }) {
  const ed = EDITORS.find((e) => e.id === id);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    closeRef.current?.focus();
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', k); };
  }, [onClose]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs, busy]);

  if (!ed || typeof document === 'undefined') return null;
  const send = async (q: string) => {
    const t = q.trim().slice(0, MAX);
    if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', text: t }];
    setMsgs(next); setText(''); setBusy(true);
    const r = await ask(id, ed.nickname, t, msgs);
    setMsgs([...next, r]); setBusy(false);
  };
  const intro = ed.intro.split('\n\n')[0];

  return createPortal(
    <div className="ec-back" onClick={onClose}>
      <section className="ec" role="dialog" aria-modal="true" aria-label={`${ed.nickname}와 대화`} onClick={(e) => e.stopPropagation()}>
        <header className="ec-head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ed.image} alt="" width={52} height={52} draggable={false} className="ec-av" style={{ background: ed.tone.bg }} />
          <div className="ec-who"><b>{ed.nickname}</b><small>{ed.name}</small></div>
          <button ref={closeRef} type="button" className="ec-x" onClick={onClose}>닫기 ×</button>
        </header>
        <div className="ec-body">
          <p className="ec-bub ec-ed" style={{ background: ed.tone.bg, color: ed.tone.fg }}>{HELLO[id]}<br />{intro}</p>
          {lines.length > 0 && (
            <div className="ec-bub ec-ed ec-pick" style={{ background: ed.tone.bg, color: ed.tone.fg }}>
              <span className="ec-pk">오늘 제가 고른 {lines.length}줄이에요</span>
              <ol>{lines.map((t, i) => { const h = hrefOf(t.key); return <li key={i}>{h ? <Link href={h} prefetch={false}>{t.text}</Link> : t.text}</li>; })}</ol>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'ec-bub ec-me' : 'ec-bub ec-ed'} style={m.role === 'editor' ? { background: ed.tone.bg, color: ed.tone.fg } : undefined}>
              <span className="ec-tx">{m.text}</span>
              {m.notice && <span className="ec-nt">{m.notice}</span>}
              {m.evidence && m.evidence.length > 0 && (
                <ul className="ec-ev">{m.evidence.slice(0, 4).map((e, j) => <li key={j}>{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer">{e.title}</a> : e.title}{e.date ? <small> {e.date}</small> : null}</li>)}</ul>
              )}
            </div>
          ))}
          {busy && <div className="ec-bub ec-ed ec-dots" style={{ background: ed.tone.bg, color: ed.tone.fg }}>{ed.nickname}가 지면을 넘겨 보는 중…</div>}
          <div ref={endRef} />
        </div>
        <footer className="ec-foot">
          {msgs.length === 0 && <div className="ec-chips">{CHIPS[id].map((c) => <button key={c} type="button" onClick={() => send(c)}>{c}</button>)}</div>}
          <form onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX} placeholder={`${ed.nickname}에게 물어보세요`} aria-label={`${ed.nickname}에게 질문`} />
            <button type="submit" disabled={busy || !text.trim()}>보내기</button>
          </form>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

export const EDITOR_CHAT_CSS = `
.ec-back { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(20,17,13,.5); backdrop-filter: blur(6px); animation: ec-fade .2s ease both; }
.ec { width: min(540px, 100%); height: min(680px, 90vh); display: flex; flex-direction: column; background: #faf8f3; border-radius: 16px; overflow: hidden; box-shadow: 0 24px 70px rgba(0,0,0,.35); animation: ec-rise .3s cubic-bezier(.22,1,.36,1) both; }
.ec-head { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid rgba(28,26,23,.1); }
.ec-av { flex: none; width: 52px; height: 52px; border-radius: 50%; object-fit: cover; }
.ec-who { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ec-who b { font-size: 16px; }
.ec-who small { font-size: 12px; color: #8a8172; }
.ec-x { all: unset; cursor: pointer; font-size: 13px; color: #8a8172; padding: 6px 8px; }
.ec-x:hover, .ec-x:focus-visible { color: #1c1a17; }
.ec-body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; scrollbar-width: thin; }
.ec-bub { margin: 0; max-width: 88%; padding: 11px 14px; border-radius: 16px; font-size: 14px; line-height: 1.65; letter-spacing: -.01em; word-break: keep-all; }
.ec-ed { align-self: flex-start; border-top-left-radius: 4px; }
.ec-me { align-self: flex-end; background: #1c1a17; color: #faf8f3; border-top-right-radius: 4px; }
.ec-pick ol { margin: 6px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font: 500 13.5px/1.55 var(--font-serif, 'Noto Serif KR', serif); }
.ec-pick a { color: inherit; text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.ec-pk { font-size: 12px; opacity: .75; }
.ec-tx { white-space: pre-wrap; }
.ec-nt { display: block; margin-top: 6px; font-size: 12px; opacity: .7; }
.ec-ev { list-style: none; margin: 8px 0 0; padding: 8px 0 0; border-top: 1px solid rgba(0,0,0,.12); display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
.ec-ev a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
.ec-ev small { opacity: .65; }
.ec-dots { opacity: .8; }
.ec-foot { border-top: 1px solid rgba(28,26,23,.1); padding: 10px 14px 14px; display: flex; flex-direction: column; gap: 8px; }
.ec-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.ec-chips button { all: unset; cursor: pointer; font-size: 12.5px; padding: 6px 11px; border-radius: 999px; border: 1px solid rgba(28,26,23,.18); color: #3b362e; }
.ec-chips button:hover, .ec-chips button:focus-visible { background: #1c1a17; color: #faf8f3; }
.ec-foot form { display: flex; gap: 8px; }
.ec-foot input { flex: 1; min-width: 0; font: inherit; font-size: 14px; padding: 10px 14px; border-radius: 999px; border: 1px solid rgba(28,26,23,.2); background: #fff; outline: none; }
.ec-foot input:focus { border-color: #1c1a17; }
.ec-foot form button { all: unset; cursor: pointer; font-size: 13px; padding: 0 16px; border-radius: 999px; background: #1c1a17; color: #faf8f3; }
.ec-foot form button:disabled { opacity: .35; cursor: default; }
@keyframes ec-fade { from { opacity: 0; } }
@keyframes ec-rise { from { opacity: 0; transform: translateY(14px) scale(.985); } }
@media (max-width: 600px) { .ec-back { padding: 0; align-items: flex-end; } .ec { width: 100%; height: 92vh; border-radius: 16px 16px 0 0; } }
@media (prefers-reduced-motion: reduce) { .ec-back, .ec { animation: none; } }
`;
