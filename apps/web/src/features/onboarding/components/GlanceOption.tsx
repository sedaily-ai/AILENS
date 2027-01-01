'use client';

import type { ReactNode } from 'react';
import type { GlanceId } from '../lib/moments';

const INK = '#111111';
const META = '#666666';

// 홈 투표판의 형태 선택 카드와 그 스타일 — 홈(MomentPicker)과 대화 화면의 기록(VoteRecap)이 같은 모양을 쓰도록 한 곳에 둔다.
export const GLANCE_OPTION_CSS = `
        .mpk-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
        .mpk-a { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; padding: 8px 8px 12px; border: none; border-radius: 16px; background: rgba(255,255,255,.5); color: ${INK}; text-align: left; font: inherit; cursor: pointer; transition: background .18s ease; }
        /* 형태마다 무대 색이 다르다 — 글은 종이, 그림은 복숭아, 소리는 하늘, 영상은 민트. 색만 봐도 어떤 형태인지 구분된다. */
        [data-stage='text'] { --stage: #f6f0e1; }
        [data-stage='comic'] { --stage: #ffe7da; }
        [data-stage='sound'] { --stage: #d9eafd; }
        [data-stage='video'] { --stage: #d5eee7; }
        [data-stage='none'] { --stage: #e8eef9; }
        /* 카드는 하늘(SkyBackdrop)과 같은 빛 아래 놓인다 — 그림자·윗변 빛·그림 위 색조·선택 포인트가 시간대 색을 따른다. 시간대를 고르기 전에는 변수가 투명·기본값이라 지금 모양 그대로다. */
        .mpk-a:hover { background: rgba(255,255,255,.72); }
        /* 고른 카드는 윤곽선 대신 흰 면과 시간대 색 그림자로 떠오른다(체크 표시가 선택을 알려 준다). */
        .mpk-a[aria-pressed='true'] { background: #fff; }
        .mpk-a:focus-visible { outline: 2px solid #5b8def; outline-offset: 2px; }
        .mpk-chk { position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--sky-accent); color: #fff; opacity: 0; transform: scale(.6); transition: opacity .18s ease, transform .18s ease; }
        .mpk-a[aria-pressed='true'] .mpk-chk { opacity: 1; transform: scale(1); }
        @media (prefers-reduced-motion: reduce) { .mpk-a, .mpk-chk { transition: none; } .mpk-a:hover { transform: none; } }
        .mpk-art { position: relative; display: flex; justify-content: center; padding: 8px 6px; border-radius: 12px; background: var(--stage); }
        .mpk-art::after { content: ''; position: absolute; inset: 0; border-radius: 11px; background: var(--sky-wash); mix-blend-mode: multiply; opacity: .6; pointer-events: none; transition: opacity .3s ease; }
        .mpk-a[aria-pressed='true'] .mpk-art::after { opacity: 1; }
        .mpk-art svg { width: 100%; max-width: 62px; height: auto; }
        .mpk-t { margin: 8px 2px 0; text-align: center; font-size: 13px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.35; word-break: keep-all; }
        /* 한 장의 도면: 왼쪽 무대(펭귄) + 오른쪽(하루 시계 + 작은 선택지 넷). 전부 면 색만 쓴다. */
        @keyframes mpk-pop { from { opacity: 0; transform: translate(-18px, 40px) scale(.6); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .mpk-pg { animation: none; } }
        .mpk-fq { padding: 12px 14px 8px; border-radius: 20px; background: rgba(255,255,255,.6); }
        .mpk-fq-h { margin: 0 0 8px; font-size: 13px; font-weight: 800; color: var(--sky-ink, ${INK}); }
        .mpk-fq-people { margin-top: 2px; }
        .mpk-fq-people .mv-dots { margin-top: 6px; max-width: 100%; }
        .mpk-fq-cap { margin: 6px 2px 4px; font-size: 12.5px; color: #6b7280; }
        .mpk-fq-cap b { font-family: 'Noto Serif KR', serif; font-size: 17px; color: var(--sky-accent); margin-right: 2px; }
        .mpk-n { display: block; margin-top: 4px; font-size: 11.5px; color: ${META}; }
`;

// 투표판 선택지 하나 — 형태 화면 그림 + 이름. 고르면 흰 면으로 바뀌고 체크가 켜진다. pct가 있으면(고른 뒤) 응답 비율을 이름 밑에 보여 준다.
export function GlanceOption({ on, tone, art, title, pct, onPick }: { on: boolean; tone: GlanceId; art: ReactNode; title: string; pct?: number; onPick: () => void }) {
  return (
  <li>
    <button type="button" className="mpk-a" data-stage={tone} aria-pressed={on} onClick={onPick}>
      <span className="mpk-chk" aria-hidden>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="mpk-art">{art}</span>
      <span className="mpk-t">{title}</span>
      <span className="mpk-n">{pct === undefined ? '\u00a0' : `${pct}%`}</span>
    </button>
  </li>
);
}
