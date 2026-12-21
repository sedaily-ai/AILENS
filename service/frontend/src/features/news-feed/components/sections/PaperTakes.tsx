'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { EDITORS } from '@ailens/domain';
import { dayListOf, type DayItem, type DayTake, type LensId } from '../../lib/paperLenses';
import { loadDayItems } from '../../lib/dayItemsApi';

// 오늘 지면 한 줄 — 에디터 4명이 각자의 시선으로 오늘 지면에서 한 줄씩 짚어 준다(기사 문장에서 뽑은 값, 생성 없음). 누르면 그 기사로 간다.
function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s?')).join('|')})`, 'g');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

export function PaperTakes({ takes, date, hrefOf }: { takes: DayTake[]; date: string; hrefOf: (key: string) => string | null }) {
  const [openId, setOpenId] = useState<LensId | null>(null);
  const [items, setItems] = useState<DayItem[] | null | 'error'>(null);
  useEffect(() => {
    if (!openId || items) return;
    let live = true;
    loadDayItems(date).then((v) => { if (live) setItems(v); }, () => { if (live) setItems('error'); });
    return () => { live = false; };
  }, [openId, items, date]);
  useEffect(() => {
    if (!openId) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenId(null); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [openId]);
  if (takes.length < 4) return null;
  const openEd = openId ? EDITORS.find((x) => x.id === openId) : undefined;
  const list = openId && Array.isArray(items) ? dayListOf(items, openId, 5) : null;
  return (
    <section className="pt" aria-label="오늘 지면, 에디터 네 명의 한 줄">
      <ul className="pt-row">
        {takes.map((t) => {
          const e = EDITORS.find((x) => x.id === t.id);
          if (!e) return null;
          const on = openId === t.id;
          return (
            <li key={t.id} className="pt-cell" data-on={on || undefined}>
              <button type="button" className="pt-link" aria-expanded={on} onClick={() => setOpenId(on ? null : t.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.image} alt="" width={40} height={40} draggable={false} className="pt-av" />
                <span className="pt-tx">
                  <b>{e.nickname}<small>{t.label}</small></b>
                  {t.text === '' ? <span className="pt-line pt-none">오늘은 마음에 드는 게 없네요</span> : <><span className="pt-line">{withMarks(t.text, t.marks)}</span><span className="pt-src">{t.source}</span></>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {openId && openEd && (
        <div className="pt-panel" role="region" aria-label={`${openEd.nickname}가 고른 오늘 지면`}>
          <p className="pt-ph"><span><b>{openEd.nickname}</b>가 오늘 지면에서 고른 것</span><button type="button" className="pt-x" onClick={() => setOpenId(null)}>닫기 ×</button></p>
          {items === null && <p className="pt-wait">오늘 지면을 훑는 중…</p>}
          {items === 'error' && <p className="pt-wait">지금은 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>}
          {list && list.length === 0 && <p className="pt-wait">오늘은 {openEd.nickname}의 취향에 맞는 문장이 없어요.</p>}
          {list && list.length > 0 && (
            <ol className="pt-list">
              {list.map((t, i) => {
                const href = hrefOf(t.key);
                const inner = <><span className="pt-line">{withMarks(t.text, t.marks)}</span><span className="pt-src">{t.source}</span></>;
                return <li key={i}>{href ? <Link href={href} prefetch={false} className="pt-item">{inner}</Link> : <span className="pt-item">{inner}</span>}</li>;
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}

export const PAPER_TAKES_CSS = `
.pt { border-bottom: 1px solid rgba(28,26,23,.18); margin: 0 0 4px; }
.pt-row { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.pt-cell { min-width: 0; }
.pt-cell + .pt-cell { border-left: 1px solid rgba(28,26,23,.12); }
.pt-link { all: unset; box-sizing: border-box; cursor: pointer; display: flex; width: 100%; gap: 11px; align-items: flex-start; padding: 12px 14px 13px; color: inherit; text-decoration: none; height: 100%; }
.pt-link:hover .pt-line { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.pt-cell[data-on] { background: rgba(28,26,23,.045); }
.pt-panel { padding: 14px 18px 16px; border-top: 1px solid rgba(28,26,23,.12); background: rgba(28,26,23,.03); }
.pt-ph { margin: 0 0 8px; font-size: 12.5px; color: #6d655a; display: flex; justify-content: space-between; align-items: baseline; }
.pt-ph b { color: #1c1a17; }
.pt-x { all: unset; cursor: pointer; font-size: 12px; color: #8a8172; }
.pt-x:hover { color: #1c1a17; }
.pt-wait { margin: 6px 0; font-size: 13px; color: #8a8172; }
.pt-list { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 2px 28px; counter-reset: n; }
.pt-list li { counter-increment: n; border-top: 1px solid rgba(28,26,23,.08); }
.pt-item { display: flex; flex-direction: column; gap: 3px; padding: 10px 0; color: inherit; text-decoration: none; }
.pt-item:hover .pt-line { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.pt-panel .pt-line { -webkit-line-clamp: 3; }
.pt-link:focus-visible { outline: 2px solid #1c1a17; outline-offset: -2px; }
.pt-av { flex: none; width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }
.pt-tx { flex: 1; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.pt-tx b { display: flex; align-items: baseline; gap: 6px; font-size: 12.5px; letter-spacing: -.01em; }
.pt-tx small { font-size: 11px; font-weight: 500; color: #8a8172; }
.pt-line { font: 500 13px/1.55 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.pt-none { color: #a39a8a; font-style: normal; }
.pt-src { font-size: 11px; color: #9a9080; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pt-src::before { content: '— '; }
.pt-line mark { background: linear-gradient(transparent 58%, rgba(236,196,92,.5) 58%); color: inherit; }
@media (max-width: 900px) { .pt-row { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; } .pt-row::-webkit-scrollbar { display: none; } .pt-cell { flex: 0 0 78%; scroll-snap-align: start; } }
`;
