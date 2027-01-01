'use client';

import type { DemoEvidence } from '../data/demoReplies';
import { evidenceKey } from '../lib/report';

// 대화에서 모아 둔 근거 기사 서랍. 빼거나 보고서로 만들 수 있다.
export function EvidenceTray({ items, onRemove, onClose, onMake }: { items: DemoEvidence[]; onRemove: (key: string) => void; onClose: () => void; onMake: () => void }) {
  return (
    <aside className="et" role="dialog" aria-label="모은 근거 기사">
      <style>{`
        .et { position: fixed; z-index: 30; top: 12px; right: 12px; bottom: 12px; width: min(360px, calc(100vw - 24px)); display: flex; flex-direction: column; border-radius: 28px; background: rgba(255,255,255,.72); border: 1px solid rgba(255,255,255,.85); backdrop-filter: blur(28px) saturate(1.4); -webkit-backdrop-filter: blur(28px) saturate(1.4); box-shadow: 0 24px 60px rgba(20,20,50,.22), 0 1px 0 #fff inset; animation: et-in .32s cubic-bezier(.2,.7,.2,1) both; }
        @keyframes et-in { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: none; } }
        .et-h { display: flex; align-items: center; justify-content: space-between; padding: 20px 20px 8px; }
        .et-h b { font-size: 15px; font-weight: 800; letter-spacing: -.01em; }
        .et-x { width: 30px; height: 30px; border: none; border-radius: 50%; background: rgba(43,40,35,.08); cursor: pointer; font-size: 14px; }
        .et-sub { margin: 0; padding: 0 20px 10px; font-size: 12px; color: #6b665c; }
        .et-list { flex: 1; overflow: auto; margin: 0; padding: 4px 14px; list-style: none; display: flex; flex-direction: column; gap: 8px; }
        .et-list li { position: relative; padding: 12px 40px 12px 14px; border-radius: 18px; background: rgba(255,255,255,.7); border: 1px solid rgba(255,255,255,.9); font-size: 13px; line-height: 1.55; }
        .et-list li b { display: block; font-weight: 700; }
        .et-list li span { color: #6b665c; font-size: 12px; }
        .et-n { position: absolute; left: -2px; top: -2px; }
        .et-rm { position: absolute; right: 10px; top: 10px; width: 24px; height: 24px; border: none; border-radius: 50%; background: transparent; color: #8f897d; cursor: pointer; }
        .et-rm:hover { background: rgba(43,40,35,.08); color: #2b2823; }
        .et-empty { padding: 28px 20px; text-align: center; font-size: 13px; color: #8f897d; line-height: 1.7; }
        .et-f { padding: 14px 16px 18px; }
        .et-make { width: 100%; height: 48px; border: none; border-radius: 24px; background: #2b2823; color: #fff; font: inherit; font-size: 14.5px; font-weight: 700; cursor: pointer; transition: background .18s, transform .18s; }
        .et-make:hover:not(:disabled) { background: var(--sky-accent, #d9604a); transform: translateY(-1px); }
        .et-make:disabled { background: rgba(43,40,35,.22); cursor: default; }
      `}</style>
      <div className="et-h">
        <b>모은 근거 · {items.length}건</b>
        <button type="button" className="et-x" onClick={onClose} aria-label="닫기">✕</button>
      </div>
      <p className="et-sub">답변의 근거 카드에서 담은 기사예요. 보고서의 각주로 쓰여요.</p>
      {items.length === 0 ? (
        <p className="et-empty">아직 담은 기사가 없어요.<br />답변 아래 근거 카드의 &lsquo;담기&rsquo;를 눌러 보세요.</p>
      ) : (
        <ol className="et-list">
          {items.map((e) => (
            <li key={evidenceKey(e)}>
              <b>{e.title}</b>
              <span>{e.date} · {e.note}</span>
              <button type="button" className="et-rm" onClick={() => onRemove(evidenceKey(e))} aria-label="빼기">✕</button>
            </li>
          ))}
        </ol>
      )}
      <div className="et-f">
        <button type="button" className="et-make" disabled={items.length === 0} onClick={onMake}>이 근거로 보고서 만들기</button>
      </div>
    </aside>
  );
}
