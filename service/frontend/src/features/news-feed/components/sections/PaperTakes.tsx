'use client';

import Link from 'next/link';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { EDITORS } from '@ailens/domain';
import { dayTripletsOf, LENS_ORDER, type DayItem, type LensId } from '../../lib/paperLenses';
import { EditorChat, EDITOR_CHAT_CSS, portraitUrl } from './EditorChat';
import { optimizedImageUrl } from '@/shared/lib/media/optimizedImage';

// 오늘 지면 한 줄 — 에디터 4명이 각자의 시선으로 오늘 지면에서 한 줄씩 짚어 준다(기사 문장에서 뽑은 값, 생성 없음). 누르면 그 기사로 간다.
function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s?')).join('|')})`, 'g');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

export function PaperTakes({ items, hrefOf }: { items: DayItem[]; hrefOf: (key: string) => string | null }) {
  const [chatId, setChatId] = useState<LensId | null>(null);
  const trip = useMemo(() => dayTripletsOf(items), [items]);
  const active = LENS_ORDER.filter((id) => trip[id].length);
  if (!active.length) return null;
  return (
    <section className="pt" aria-label="지면에서 에디터가 고른 문장">
      <ul className="pt-row">
        {active.map((id) => {
          const e = EDITORS.find((x) => x.id === id);
          if (!e) return null;
          const lines = trip[id];
          const [lead] = lines;
          const href = hrefOf(lead.key);
          const inner = withMarks(lead.text, lead.marks);
          return (
            <li key={id} className="pt-cell">
              <button type="button" className="pt-head" onClick={() => setChatId(id)} aria-label={`${e.nickname} 소개와 추천 문장 보기`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={optimizedImageUrl(portraitUrl(id), 36 * 3)} alt="" width={36} height={36} draggable={false} loading="lazy" decoding="async" className="pt-av" />
                <b>{e.nickname}</b><small>{lead.label}</small>
                <span className="pt-talk">{lines.length > 1 ? `${lines.length - 1}개 더` : '소개'} ▸</span>
              </button>
              {href ? <Link href={href} prefetch={false} className="pt-item">{inner}</Link> : <span className="pt-item">{inner}</span>}
            </li>
          );
        })}
      </ul>
      {chatId && <EditorChat id={chatId} lines={trip[chatId]} hrefOf={hrefOf} onClose={() => setChatId(null)} />}
    </section>
  );
}

export const PAPER_TAKES_CSS = `
${EDITOR_CHAT_CSS}
.pt { border-bottom: 1px solid rgba(28,26,23,.18); margin: 0 0 4px; }
.pt-row { list-style: none; margin: 0; padding: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
.pt-cell { min-width: 0; padding: 13px 16px 14px; }
.pt-cell + .pt-cell { border-left: 1px solid rgba(28,26,23,.12); }
.pt-head { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.pt-head:focus-visible { outline: 2px solid #1c1a17; outline-offset: 3px; border-radius: 8px; }
.pt-av { transition: transform .2s ease; }
.pt-head:hover .pt-av { transform: scale(1.08); }
.pt-talk { margin-left: auto; font-size: 11px; color: #6a6052; white-space: nowrap; }
.pt-head:hover .pt-talk, .pt-head:focus-visible .pt-talk { text-decoration: underline; text-underline-offset: 3px; }
@media (min-width:901px) and (max-width:1199px) { .pt-head small { display:none; } }
.pt-av { flex: none; width: 36px; height: 36px; border-radius: 50%; object-fit: cover; object-position: center 16%; }
.pt-head b { font-size: 13px; letter-spacing: -.01em; }
.pt-head small { font-size: 11px; color: #8a8172; }
.pt-item { display: block; border-top: 1px solid rgba(28,26,23,.1); padding-top: 8px; color: inherit; text-decoration: none; font: 500 14px/1.6 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; overflow-wrap: anywhere; }
a.pt-item:hover { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
a.pt-item:focus-visible { outline: 2px solid #1c1a17; outline-offset: 2px; }
.pt-item mark { background: linear-gradient(transparent 58%, rgba(236,196,92,.5) 58%); color: inherit; }
@media (max-width: 900px) { .pt-row { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; } .pt-row::-webkit-scrollbar { display: none; } .pt-cell { flex: 0 0 max(78%, 240px); scroll-snap-align: start; } .pt-cell:only-child { flex-basis:100%; } .pt-head { min-height: 44px; padding: 4px 0; margin-bottom: 4px; } }
`;
