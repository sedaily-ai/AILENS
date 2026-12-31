'use client';

import { EditorPortrait } from '@/entities/editor';
import Link from 'next/link';
import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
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
    <section className="pt" aria-labelledby="home-editors">
      <header className="pt-top">
        <h2 id="home-editors">에디터 톡</h2>
        <Link href="/character-chat" prefetch={false} aria-label="에디터 톡 전체보기">전체보기 →</Link>
      </header>
      <ul className="pt-row">
        {active.map((id) => {
          const e = EDITORS.find((x) => x.id === id);
          if (!e) return null;
          const lines = trip[id];
          const [lead] = lines;
          const href = hrefOf(lead.key);
          const inner = withMarks(lead.text, lead.marks);
          return (
            <li key={id} className="pt-cell" style={{ '--editor-ink': e.tone.fg } as CSSProperties}>
              <button type="button" className="pt-head" aria-haspopup="dialog" onClick={() => setChatId(id)}
                aria-label={`${e.nickname} 소개와 추천 ${lines.length}문장 보기`}>
                <EditorPortrait editorId={id} size={42} src={optimizedImageUrl(portraitUrl(id), 42 * 3)} className="pt-av" />
                <span className="pt-profile">
                  <b>{e.nickname}</b>
                  <small>{lead.label}</small>
                </span>
                <span className="pt-talk">
                  <span>{lines.length}문장 보기</span><ChevronRight size={15} aria-hidden />
                </span>
              </button>
              {href ? (
                <Link href={href} prefetch={false} className="pt-item">
                  {inner}<span className="pt-link"><ArrowUpRight size={15} aria-hidden /></span>
                  <span className="sr-only"> 기사 읽기</span>
                </Link>
              ) : <span className="pt-item">{inner}</span>}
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
/* 넓은 지면은 4단, 태블릿은 2단, 휴대폰은 세로 목록으로 읽는다. */
.pt-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.pt-top h2 { margin: 0; color: #1c1a17; font-size: 20px; font-weight: 750; line-height: 1.35; letter-spacing: -.04em; }
.pt-top a { padding: 8px 0; color: #194975; font-size: 13px; font-weight: 700; letter-spacing: -.025em; }
.pt-top a:hover { text-decoration: underline; text-underline-offset: 4px; }
.pt-row { list-style: none; margin: 0; padding: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
.pt-cell { min-width: 0; padding: 14px clamp(10px, 1.15vw, 17px) 16px; container-type: inline-size; }
.pt-cell + .pt-cell { border-left: 1px solid #1c1a1726; }
.pt-head { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: flex; align-items: center; gap: 10px; min-height: 44px; margin-bottom: 9px; }
.pt-head:focus-visible, a.pt-item:focus-visible { outline: 2px solid var(--editor-ink); outline-offset: 3px; }
.pt-av { flex: none; width: 42px; height: 42px; border-radius: 50%; object-fit: cover; object-position: center 16%; outline: 1px solid color-mix(in srgb, var(--editor-ink) 34%, transparent); outline-offset: 2px; }
.pt-profile { display: grid; min-width: 0; gap: 3px; line-height: 1.3; }
.pt-profile b { white-space: nowrap; font-size: 16px; font-weight: 750; letter-spacing: -.025em; }
.pt-profile small { color: var(--editor-ink); font-size: 13px; font-weight: 600; letter-spacing: -.02em; word-break: keep-all; }
.pt-talk { margin-left: auto; display: inline-flex; align-items: center; gap: 2px; font-size: 12px; font-weight: 550; color: #58574f; white-space: nowrap; }
.pt-head:is(:hover, :focus-visible) .pt-talk { color: var(--editor-ink); text-decoration: underline; text-underline-offset: 3px; }
.pt-item { display: block; color: inherit; text-decoration: none; font: 500 14.5px/1.66 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; overflow-wrap: anywhere; text-wrap: pretty; }
a.pt-item:is(:hover,:focus-visible) { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; text-decoration-color: var(--editor-ink); }
.pt-item mark { background: linear-gradient(transparent 62%, color-mix(in srgb, var(--editor-ink) 18%, transparent) 62%); color: inherit; }
.pt-link { white-space: nowrap; color: var(--editor-ink); }
.pt-link::before { content: '\\2060'; }
.pt-link svg { display: inline-block; vertical-align: -.12em; margin-left: 2px; }
@container (max-width: 214px) {
  .pt-head { gap: 8px; }
  .pt-av { width: 34px; height: 34px; }
  .pt-talk span { display: none; }
}
@media (max-width: 899px) {
  .pt-row { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pt-cell:nth-child(odd) { border-left: none; }
  .pt-cell:nth-child(odd):last-child { grid-column: 1 / -1; }
  .pt-cell:nth-child(n+3) { border-top: 1px solid #1c1a1726; }
  .pt-item { font-size: 15px; }
}
@media (max-width: 599px) {
  .pt-row { display: block; }
  .pt-cell { padding: 15px 3px; }
  .pt-cell + .pt-cell { border-left: none; border-top: 1px solid #1c1a1726; }
  .pt-talk { font-size: 13px; }
  .pt-item { min-height: 44px; }
}
`;
