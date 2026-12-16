'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { DEMO_REPLIES, matchDemoReply, type DemoReply } from '../data/demoReplies';

const INK = '#2b2823';
const PAPER = '#f3f2ee';
const RULE = '#d3d0c6';
const SOFT = '#6b665c';
const FAINT = '#8f897d';

type Msg = { id: number; role: 'user' | 'ai'; text: string; reply?: DemoReply };

const DATE_LABEL = '기준일 2026.12.16';

export function ChatPage() {
  const intro = DEMO_REPLIES.intro;
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, role: 'ai', text: intro.text, reply: intro }]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, busy]);

  const ask = (text: string, replyId: string) => {
    if (busy) return;
    const reply = DEMO_REPLIES[replyId] ?? DEMO_REPLIES.fallback;
    const userId = nextId.current++;
    const aiId = nextId.current++;
    setMsgs((prev) => [...prev, { id: userId, role: 'user', text }]);
    setDraft('');
    setBusy(true);
    window.setTimeout(() => {
      setMsgs((prev) => [...prev, { id: aiId, role: 'ai', text: reply.text, reply }]);
      setBusy(false);
    }, 700);
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    ask(text, matchDemoReply(text));
  };

  const lastAiId = [...msgs].reverse().find((m) => m.role === 'ai')?.id;

  return (
    <div className="cp">
      <style>{`
        .cp { min-height: 100dvh; background: ${PAPER}; color: ${INK}; display: flex; flex-direction: column; }
        .cp-hdr { position: sticky; top: 0; z-index: 10; background: ${PAPER}; border-bottom: 1px solid ${INK}; box-shadow: 0 2px 0 ${PAPER}, 0 3px 0 ${RULE}; }
        .cp-hdr-in { max-width: 720px; margin: 0 auto; padding: 12px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .cp-back { font-size: 13px; font-weight: 700; color: ${SOFT}; text-decoration: none; }
        .cp-back:hover { color: ${INK}; }
        .cp-title { font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: 18px; letter-spacing: -.01em; }
        .cp-date { font-size: 11.5px; color: ${FAINT}; white-space: nowrap; }
        .cp-main { flex: 1; width: 100%; max-width: 720px; margin: 0 auto; padding: 24px 20px 12px; display: flex; flex-direction: column; gap: 18px; }
        .cp-row { display: flex; flex-direction: column; gap: 8px; max-width: 100%; }
        .cp-row.me { align-items: flex-end; }
        .cp-row.ai { align-items: flex-start; }
        .cp-bub { max-width: 88%; padding: 11px 14px; border-radius: 16px; font-size: 14.5px; line-height: 1.7; word-break: keep-all; }
        .cp-bub.me { background: ${INK}; color: ${PAPER}; border-bottom-right-radius: 5px; }
        .cp-bub.ai { background: #fff; border: 1px solid ${RULE}; border-bottom-left-radius: 5px; }
        .cp-ev { width: 88%; display: flex; flex-direction: column; gap: 6px; }
        .cp-ev-h { font-size: 11px; font-weight: 800; letter-spacing: .08em; color: ${SOFT}; }
        .cp-card { background: #faf9f5; border: 1px solid ${RULE}; border-left: 3px solid ${INK}; border-radius: 10px; padding: 9px 12px; font-size: 13px; line-height: 1.55; }
        .cp-card b { font-weight: 800; }
        .cp-card span { display: block; color: ${SOFT}; font-size: 12px; }
        .cp-notice { width: 88%; font-size: 12.5px; line-height: 1.6; color: #7a4b12; background: #fff7ec; border: 1px solid #e6c9a0; border-radius: 10px; padding: 8px 12px; }
        .cp-chips { display: flex; flex-wrap: wrap; gap: 7px; max-width: 100%; }
        .cp-chip { border: 1px solid ${INK}; border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px; background: #fff; color: ${INK}; cursor: pointer; }
        .cp-chip:hover:not(:disabled) { background: ${INK}; color: #fff; }
        .cp-chip:disabled { opacity: .4; cursor: default; }
        .cp-wait { font-size: 13px; color: ${FAINT}; padding-left: 4px; }
        .cp-foot { position: sticky; bottom: 0; background: ${PAPER}; border-top: 1px solid ${RULE}; }
        .cp-form { max-width: 720px; margin: 0 auto; padding: 12px 20px calc(14px + env(safe-area-inset-bottom)); display: flex; gap: 8px; }
        .cp-input { flex: 1; min-width: 0; height: 46px; padding: 0 16px; border: 1px solid ${INK}; border-radius: 14px; background: #fff; font: inherit; font-size: 14.5px; color: ${INK}; }
        .cp-input:focus { outline: none; box-shadow: 0 0 0 3px rgba(43,40,35,.12); }
        .cp-send { height: 46px; padding: 0 18px; border: none; border-radius: 14px; background: ${INK}; color: ${PAPER}; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
        .cp-send:disabled { background: #b9b5aa; cursor: default; }
        .cp-demo { max-width: 720px; margin: 0 auto; padding: 0 20px 10px; font-size: 11px; color: ${FAINT}; }
        @media (prefers-reduced-motion: reduce) { .cp-main * { scroll-behavior: auto; } }
      `}</style>

      <header className="cp-hdr">
        <div className="cp-hdr-in">
          <Link href="/" className="cp-back">← 홈</Link>
          <span className="cp-title">LENS 대화</span>
          <span className="cp-date">{DATE_LABEL}</span>
        </div>
      </header>

      <main className="cp-main" aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={`cp-row ${m.role === 'user' ? 'me' : 'ai'}`}>
            <div className={`cp-bub ${m.role === 'user' ? 'me' : 'ai'}`}>{m.text}</div>

            {m.role === 'ai' && m.reply?.evidence && (
              <div className="cp-ev">
                <span className="cp-ev-h">근거 기사 · {m.reply.evidence.length}건</span>
                {m.reply.evidence.map((e) => (
                  <div key={e.title + e.date} className="cp-card">
                    <b>{e.title}</b> <span style={{ display: 'inline', marginLeft: 4 }}>{e.date}</span>
                    <span>{e.note}</span>
                  </div>
                ))}
              </div>
            )}

            {m.role === 'ai' && m.reply?.notice && <div className="cp-notice" role="note">{m.reply.notice}</div>}

            {m.role === 'ai' && m.id === lastAiId && m.reply && m.reply.chips.length > 0 && (
              <div className="cp-chips">
                {m.reply.chips.map((c) => (
                  <button key={c.label} type="button" className="cp-chip" disabled={busy} onClick={() => ask(c.label, c.next)}>
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {busy && <p className="cp-wait">생각 중…</p>}
        <div ref={endRef} />
      </main>

      <div className="cp-foot">
        <form
          className="cp-form"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            className="cp-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="무엇이든 물어보세요"
            aria-label="질문 입력"
            disabled={busy}
            maxLength={300}
          />
          <button type="submit" className="cp-send" disabled={busy || !draft.trim()}>
            보내기
          </button>
        </form>
        <p className="cp-demo">데모 화면입니다. 응답은 고정 시안이며 실제 기사·수치가 아닙니다.</p>
      </div>
    </div>
  );
}
