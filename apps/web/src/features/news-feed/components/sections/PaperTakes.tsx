'use client';

import { editorLabel, hookOf, talkHref, talkRoomHref } from '@/entities/editor';
import Image from 'next/image';
import Link from 'next/link';
import { Fragment, useEffect, type CSSProperties, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { EDITORS } from '@ailens/domain';
import type { EditorPicks } from '../../lib/editorPicks';
import { josa } from '@/shared/lib/content/josa';
import { markPattern, LENS_ORDER } from '../../lib/paperLenses';

// 에디터 톡 카드 네 장. 문장은 모두 오늘 기사에 있는 문장 그대로다(고르는 규칙: lib/paperLenses.ts).
// 그림·이름·더 보기는 에디터 톡 첫 화면, 제목은 기사 속 그 문장, 문장은 그 에디터와 그 기사의 대화방으로 간다.
function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  return text.split(markPattern(marks)).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

const HERE = '#home-editors';

/** 대화방에서 돌아오면(#home-editors) 이 구역으로 내려간다. 위쪽 사진이 늦게 들어와 밀리면 다시 맞추고, 독자가 먼저 움직였으면 그만둔다. */
function useReturnHere() {
  useEffect(() => {
    if (window.location.hash !== HERE) return;
    const go = () => document.getElementById(HERE.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' });
    const timers = [0, 350, 1200, 2400].map((ms) => window.setTimeout(go, ms));
    const stop = () => timers.forEach(clearTimeout);
    const moves = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    moves.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    return () => { stop(); moves.forEach((name) => window.removeEventListener(name, stop)); };
  }, []);
}
/** 떠나기 전에 지금 자리를 주소에 남겨, 브라우저의 뒤로 가기로도 이 구역에 돌아온다. */
const keepPlace = () => window.history.replaceState(window.history.state, '', HERE);

export function PaperTakes({ picks }: { picks?: EditorPicks }) {
  useReturnHere();
  const active = LENS_ORDER.filter((id) => picks?.[id]?.length);
  if (!picks || !active.length) return null;
  return (
    <section className="pt" aria-labelledby="home-editors">
      <header className="pt-top">
        <h2 id="home-editors">에디터 톡</h2>
        <p>AI 에디터 {active.length}명이 오늘 기사에서 고른 문장</p>
        <Link href="/character-chat" prefetch={false} aria-label="에디터 톡 전체보기">전체보기 →</Link>
      </header>
      <ul className="pt-row" onClickCapture={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && (e.target as Element).closest('a')) keepPlace(); }}>
        {active.map((id) => {
          const [lead, ...rest] = picks[id];
          const name = editorLabel(id);
          return (
            <li key={id} className="pt-cell" style={{ '--editor-ink': EDITORS.find((e) => e.id === id)?.tone.fg } as CSSProperties}>
              <Link href={talkHref(id)} prefetch={false} className="pt-who">
                {/* 정사각형 원본을 자르지 않고 그대로 보여 얼굴이 잘리지 않는다. */}
                <Image src={`/characters/${id}.webp`} alt="" width={720} height={720} sizes="(max-width: 1023px) 300px, 320px" />
                <b>{name}</b>
                <small>{hookOf(id)}</small>
              </Link>
              <Link href={lead.href} prefetch={false} className="pt-title">
                {lead.day && <em>{lead.day} 기사</em>}{lead.title}<span className="sr-only"> 기사에서 이 문장 보기</span>
              </Link>
              <Link href={talkRoomHref(id, lead.storyId, 0)} prefetch={false} className="pt-item">
                <span className="pt-line">{withMarks(lead.line, lead.marks)}</span><span className="sr-only"> 이 문장으로 {josa(name, '와/과')} 대화하기</span>
              </Link>
              <Link href={talkHref(id)} prefetch={false} className="pt-more" aria-label={`${name} ${rest.length ? `${rest.length}문장 더 보기` : '에디터 톡 열기'}`}>
                {rest.length ? `${rest.length}문장 더 보기` : '에디터 톡 열기'}<ChevronRight size={16} aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export const PAPER_TAKES_CSS = `
.pt { margin: 0 0 4px; }
.pt-top { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 12px; margin-bottom: 14px; }
.pt-top h2 { margin: 0; color: var(--lens-ink, #1c1a17); font-size: 20px; font-weight: 750; line-height: 1.35; letter-spacing: -.04em; scroll-margin-top: calc(84px + var(--hdr-mast, 0px)); }
.pt-top p { margin: 0; color: var(--lens-secondary, #58574f); font-size: 14px; letter-spacing: -.025em; word-break: keep-all; }
.pt-top a { margin-left: auto; padding: 8px 0; color: var(--lens-link, #194975); font-size: 13px; font-weight: 700; letter-spacing: -.025em; }
.pt-top a:hover { text-decoration: underline; text-underline-offset: 4px; }
.pt-row { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; }
/* position: 안의 화면 읽기용 글자가 카드 줄 밖으로 새어 화면 폭을 넓히지 않게 가둔다. */
.pt-cell { position: relative; min-width: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--lens-panel, #fff); border: 1px solid #1c1a1724; border-radius: 12px; }
.pt-cell a { color: inherit; text-decoration: none; }
.pt-cell a:focus-visible { outline: 2px solid var(--editor-ink); outline-offset: -3px; border-radius: 12px; }
.pt-who { display: grid; }
.pt-who img { display: block; width: 100%; height: auto; aspect-ratio: 1; margin-bottom: 14px; }
.pt-who b { padding: 0 16px; font-size: 17px; font-weight: 750; line-height: 1.35; letter-spacing: -.03em; }
.pt-who small { padding: 3px 16px 0; color: var(--lens-link, var(--editor-ink)); font-size: 13px; font-weight: 600; line-height: 1.45; letter-spacing: -.02em; word-break: keep-all; }
.pt-title { display: block; margin: 12px 16px 0; padding: 12px 0 0; border-top: 1px solid #1c1a171f; color: var(--lens-secondary, #58574f) !important; font-size: 13px; font-weight: 600; line-height: 1.5; letter-spacing: -.02em; word-break: keep-all; overflow-wrap: anywhere; }
.pt-title em { margin-right: 6px; color: var(--lens-link, var(--editor-ink)); font-style: normal; }
.pt-item { display: block; padding: 7px 16px 12px; font: 600 16px/1.62 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.035em; word-break: keep-all; overflow-wrap: anywhere; }
/* 짧은 문장이 없는 날에만 긴 문장이 온다. 그때도 세 줄까지만 보인다. */
.pt-line { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.pt-item mark { background: linear-gradient(transparent 62%, color-mix(in srgb, var(--editor-ink) 18%, transparent) 62%); color: inherit; }
.pt-more { display: flex; align-items: center; justify-content: space-between; min-height: 46px; margin-top: auto; padding: 0 12px 0 16px; border-top: 1px solid #1c1a171f; color: var(--lens-link, var(--editor-ink)) !important; font-size: 13.5px; font-weight: 700; letter-spacing: -.02em; }
@media (hover: hover) {
  .pt-who:hover b, .pt-title:hover, .pt-item:hover, .pt-more:hover { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
}
/* 네 장이 좁게 놓이는 폭에서는 글자를 줄여 세 줄을 지킨다. */
@media (min-width: 1024px) and (max-width: 1279px) {
  .pt-item { padding-inline: 13px; font-size: 14px; }
  .pt-title { margin-inline: 13px; }
  .pt-who b, .pt-who small { padding-inline: 13px; }
}
/* 좁은 화면은 옆으로 넘긴다. 카드 폭을 화면보다 좁게 두어 다음 카드가 살짝 보인다. */
@media (max-width: 1023px) {
  .pt-row { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: min(76vw, 290px); gap: 12px; margin-inline: calc(-1 * var(--feed-gutter, 24px)); padding-inline: var(--feed-gutter, 24px); overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scroll-padding-inline: var(--feed-gutter, 24px); scrollbar-width: none; }
  .pt-row::-webkit-scrollbar { display: none; }
  .pt-cell { scroll-snap-align: start; }
}
@media (max-width: 599px) {
  .pt-top p { order: 3; width: 100%; }
}
`;
