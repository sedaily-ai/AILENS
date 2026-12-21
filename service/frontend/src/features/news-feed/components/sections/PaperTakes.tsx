'use client';

import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { EDITORS } from '@ailens/domain';
import type { DayTake } from '../../lib/paperLenses';

// 오늘 지면 한 줄 — 에디터 4명이 각자의 시선으로 오늘 지면에서 한 줄씩 짚어 준다(기사 문장에서 뽑은 값, 생성 없음). 누르면 그 기사로 간다.
function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s?')).join('|')})`, 'g');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

export function PaperTakes({ takes, hrefOf }: { takes: DayTake[]; hrefOf: (key: string) => string | null }) {
  if (takes.length < 4) return null;
  const empty = (t: DayTake) => t.text === '';
  return (
    <section className="pt" aria-label="오늘 지면, 에디터 네 명의 한 줄">
      <ul className="pt-row">
        {takes.map((t) => {
          const e = EDITORS.find((x) => x.id === t.id);
          if (!e) return null;
          const href = empty(t) ? null : hrefOf(t.key);
          const body = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.image} alt="" width={40} height={40} draggable={false} className="pt-av" />
              <span className="pt-tx">
                <b>{e.nickname}<small>{t.label}</small></b>
                {empty(t) ? <span className="pt-line pt-none">오늘은 마음에 드는 게 없네요</span> : <><span className="pt-line">{withMarks(t.text, t.marks)}</span><span className="pt-src">{t.source}</span></>}
              </span>
            </>
          );
          return <li key={t.id} className="pt-cell">{href ? <Link href={href} prefetch={false} className="pt-link">{body}</Link> : <span className="pt-link">{body}</span>}</li>;
        })}
      </ul>
    </section>
  );
}

export const PAPER_TAKES_CSS = `
.pt { border-bottom: 1px solid rgba(28,26,23,.18); margin: 0 0 4px; }
.pt-row { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); }
.pt-cell + .pt-cell { border-left: 1px solid rgba(28,26,23,.12); }
.pt-link { display: flex; gap: 11px; align-items: flex-start; padding: 12px 14px 13px; color: inherit; text-decoration: none; height: 100%; }
.pt-link:hover .pt-line { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.pt-link:focus-visible { outline: 2px solid #1c1a17; outline-offset: -2px; }
.pt-av { flex: none; width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }
.pt-tx { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.pt-tx b { display: flex; align-items: baseline; gap: 6px; font-size: 12.5px; letter-spacing: -.01em; }
.pt-tx small { font-size: 11px; font-weight: 500; color: #8a8172; }
.pt-line { font: 500 13px/1.55 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.pt-none { color: #a39a8a; font-style: normal; }
.pt-src { font-size: 11px; color: #9a9080; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pt-src::before { content: '— '; }
.pt-line mark { background: linear-gradient(transparent 58%, rgba(236,196,92,.5) 58%); color: inherit; }
@media (max-width: 900px) { .pt-row { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; } .pt-row::-webkit-scrollbar { display: none; } .pt-cell { flex: 0 0 78%; scroll-snap-align: start; } }
`;
