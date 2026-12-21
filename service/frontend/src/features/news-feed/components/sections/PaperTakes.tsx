'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { EDITORS } from '@ailens/domain';
import { dayTripletsOf, LENS_ORDER, type DayItem, type LensId } from '../../lib/paperLenses';
import { loadDayItems } from '../../lib/dayItemsApi';
import { EditorChat, EDITOR_CHAT_CSS, portraitUrl } from './EditorChat';
import { optimizedImageUrl } from '@/shared/lib/media/optimizedImage';

// 오늘 지면 한 줄 — 에디터 4명이 각자의 시선으로 오늘 지면에서 한 줄씩 짚어 준다(기사 문장에서 뽑은 값, 생성 없음). 누르면 그 기사로 간다.
function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s?')).join('|')})`, 'g');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

export function PaperTakes({ date, hrefOf }: { date: string; hrefOf: (key: string) => string | null }) {
  const [chatId, setChatId] = useState<LensId | null>(null);
  const [items, setItems] = useState<DayItem[] | null | 'error'>(null);
  useEffect(() => {
    let live = true;
    loadDayItems(date).then((v) => { if (live) setItems(v); }, () => { if (live) setItems('error'); });
    return () => { live = false; };
  }, [date]);
  if (items === 'error') return null;
  const trip = Array.isArray(items) ? dayTripletsOf(items, 3) : null;
  return (
    <section className="pt" aria-label="오늘 지면, 에디터 네 명의 3줄 요약">
      <ul className="pt-row">
        {LENS_ORDER.map((id) => {
          const e = EDITORS.find((x) => x.id === id);
          if (!e) return null;
          const lines = trip?.[id] ?? [];
          return (
            <li key={id} className="pt-cell">
              <button type="button" className="pt-head" onClick={() => setChatId(id)} aria-label={`${e.nickname} 소개 보기`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={optimizedImageUrl(portraitUrl(id), 36 * 3)} alt="" width={36} height={36} draggable={false} loading="lazy" decoding="async" className="pt-av" />
                <b>{e.nickname}</b><small>{LABELS[id]}</small>
                <span className="pt-talk">소개 ▸</span>
              </button>
              {trip === null ? (
                <ol className="pt-list" aria-hidden><li className="pt-sk" /><li className="pt-sk" /><li className="pt-sk" /></ol>
              ) : lines.length === 0 ? (
                <p className="pt-none">오늘은 마음에 드는 게 없네요</p>
              ) : (
                <ol className="pt-list">
                  {lines.map((t, i) => {
                    const href = hrefOf(t.key);
                    const inner = withMarks(t.text, t.marks);
                    return <li key={i}>{href ? <Link href={href} prefetch={false} className="pt-item">{inner}</Link> : <span className="pt-item">{inner}</span>}</li>;
                  })}
                </ol>
              )}
            </li>
          );
        })}
      </ul>
      {chatId && <EditorChat id={chatId} lines={trip?.[chatId] ?? []} hrefOf={hrefOf} onClose={() => setChatId(null)} />}
    </section>
  );
}

const LABELS: Record<LensId, string> = { mincheol: '숫자와 앞날', haeun: '사람의 목소리', junseo: '달라지는 제도', soyul: '생활 속 쉬운 말' };

export const PAPER_TAKES_CSS = `
${EDITOR_CHAT_CSS}
.pt { border-bottom: 1px solid rgba(28,26,23,.18); margin: 0 0 4px; }
.pt-row { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.pt-cell { min-width: 0; padding: 13px 16px 14px; }
.pt-cell + .pt-cell { border-left: 1px solid rgba(28,26,23,.12); }
.pt-head { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.pt-head:focus-visible { outline: 2px solid #1c1a17; outline-offset: 3px; border-radius: 8px; }
.pt-av { transition: transform .2s ease; }
.pt-head:hover .pt-av { transform: scale(1.08); }
.pt-talk { margin-left: auto; font-size: 11px; color: #8a8172; opacity: 0; transition: opacity .2s; white-space: nowrap; }
.pt-head:hover .pt-talk, .pt-head:focus-visible .pt-talk { opacity: 1; }
@media (hover: none) { .pt-talk { opacity: 1; } }
.pt-av { flex: none; width: 36px; height: 36px; border-radius: 50%; object-fit: cover; object-position: center 16%; }
.pt-head b { font-size: 13px; letter-spacing: -.01em; }
.pt-head small { font-size: 11px; color: #8a8172; }
.pt-list { list-style: none; margin: 0; padding: 0; counter-reset: n; }
.pt-list li { counter-increment: n; position: relative; padding: 6px 0 6px 18px; border-top: 1px solid rgba(28,26,23,.07); }
.pt-list li::before { content: counter(n); position: absolute; left: 0; top: 7px; font: 600 11px/1.6 var(--font-sans, sans-serif); color: #a39a8a; }
.pt-item { display: block; color: inherit; text-decoration: none; font: 500 13px/1.5 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
a.pt-item:hover { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
a.pt-item:focus-visible { outline: 2px solid #1c1a17; outline-offset: 2px; }
.pt-item mark { background: linear-gradient(transparent 58%, rgba(236,196,92,.5) 58%); color: inherit; }
.pt-none { margin: 6px 0; font-size: 13px; color: #a39a8a; }
.pt-sk { height: 38px; }
.pt-sk::after { content: ''; display: block; height: 10px; margin-top: 4px; border-radius: 5px; background: rgba(28,26,23,.06); width: 88%; }
@media (max-width: 900px) { .pt-row { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; } .pt-row::-webkit-scrollbar { display: none; } .pt-cell { flex: 0 0 78%; scroll-snap-align: start; } .pt-head { min-height: 44px; padding: 4px 0; margin-bottom: 4px; } }
`;
