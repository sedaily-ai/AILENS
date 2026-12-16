'use client';

import { useState } from 'react';
import type { ReportDoc } from '../lib/report';

// 대화 속 보고서 초안 카드 — 문장마다 각주 번호, 근거 없는 문장은 따로 표시한다. PDF 저장은 시안(버튼 동작만).
export function ReportCard({ doc }: { doc: ReportDoc }) {
  const [state, setState] = useState<'idle' | 'making' | 'done'>('idle');
  const makePdf = () => {
    setState('making');
    window.setTimeout(() => setState('done'), 1400);
  };
  return (
    <article className="rc">
      <style>{`
        .rc { width: 100%; max-width: 620px; padding: 22px 24px 18px; border-radius: 28px; background: rgba(255,255,255,.78); border: 1px solid rgba(255,255,255,.9); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: 0 18px 48px rgba(30,30,60,.12), 0 1px 0 #fff inset; }
        .rc-k { font-size: 10.5px; font-weight: 800; letter-spacing: .16em; color: var(--sky-accent, #d9604a); }
        .rc h3 { margin: 6px 0 14px; font-family: 'Noto Serif KR', serif; font-size: 20px; font-weight: 900; letter-spacing: -.02em; line-height: 1.35; }
        .rc h4 { margin: 14px 0 6px; font-size: 13.5px; font-weight: 800; }
        .rc p { margin: 0 0 6px; font-size: 14.5px; line-height: 1.8; }
        .rc sup a { color: var(--sky-accent, #d9604a); font-weight: 800; font-size: 10.5px; text-decoration: none; margin-left: 1px; }
        .rc .rc-none { display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: 999px; background: #fff3e0; color: #9a5b10; font-size: 10.5px; font-weight: 700; vertical-align: 1px; }
        .rc-src { margin: 14px 0 0; padding: 12px 0 0; border-top: 1px solid rgba(43,40,35,.12); list-style: none; font-size: 12px; color: #6b665c; line-height: 1.7; }
        .rc-src b { color: #2b2823; font-weight: 700; margin-right: 6px; }
        .rc-act { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
        .rc-pdf { height: 42px; padding: 0 20px; border: none; border-radius: 21px; background: #2b2823; color: #fff; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; transition: background .18s; }
        .rc-pdf:hover:not(:disabled) { background: var(--sky-accent, #d9604a); }
        .rc-pdf:disabled { background: rgba(43,40,35,.3); cursor: default; }
        .rc-note { font-size: 11.5px; color: #8f897d; }
      `}</style>
      <span className="rc-k">REPORT · 초안</span>
      <h3>{doc.title}</h3>
      {doc.sections.map((s) => (
        <section key={s.heading}>
          <h4>{s.heading}</h4>
          {s.lines.map((l) => (
            <p key={l.text}>
              {l.text}
              {l.refs.length > 0 ? (
                <sup>{l.refs.map((r) => <a key={r} href={`#rc-s${r}`}>[{r}]</a>)}</sup>
              ) : (
                <span className="rc-none">근거 없음 · 직접 확인 필요</span>
              )}
            </p>
          ))}
        </section>
      ))}
      <ol className="rc-src">
        {doc.sources.map((e, i) => (
          <li key={e.title + e.date} id={`rc-s${i + 1}`}><b>[{i + 1}]</b>{e.title} · 서울경제 {e.date}</li>
        ))}
      </ol>
      <div className="rc-act">
        <button type="button" className="rc-pdf" onClick={makePdf} disabled={state === 'making'}>
          {state === 'idle' ? 'PDF로 저장' : state === 'making' ? '만드는 중…' : 'PDF 다시 만들기'}
        </button>
        <span className="rc-note">{state === 'done' ? '시안이라 파일은 만들어지지 않아요.' : '목차·각주·출처가 담겨요.'}</span>
      </div>
    </article>
  );
}
