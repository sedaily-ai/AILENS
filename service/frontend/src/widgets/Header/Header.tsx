'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserMenu } from '@/features/auth';
import { prefetchSearchIndex } from '@/shared/lib/search/searchIndex';
import { CategoryHoverMenu, useCategoryHover } from './CategoryHoverMenu';
import { HeaderSearch } from './HeaderSearch';

function trapDialogTab(e: React.KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== 'Tab') return;
  const dialog = e.currentTarget;
  const controls = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
  const first = controls[0];
  const last = controls.at(-1);
  const active = document.activeElement;
  if (!first) { e.preventDefault(); dialog.focus(); return; }
  if (active === dialog || !dialog.contains(active) || (e.shiftKey ? active === first : active === last)) {
    e.preventDefault();
    (e.shiftKey ? last : first)?.focus();
  }
}

/**
 * 전 페이지 공용 상단 헤더 (7곳 복붙 통합).
 * - PC: 가로 탭바 + 검색창.
 * - 모바일·태블릿(COMPACT_MEDIA): 돋보기 + 햄버거 드로어. 본문 레이아웃의 분기점과는 별개다.
 * 탭은 호출부가 buildHeaderTabs()(shared/lib/headerTabs.ts)로 만든 href 이동 탭 배열을 넘긴다.
 */

export type HeaderTab = {
  key: string;
  label: string;
  active?: boolean;
  href: string;
  // 'more': 콘텐츠 브라우징이 아닌 부가 기능(타임라인·게임 등)으로, 데스크톱 1차 줄에는 두지 않는다.
  // 생략하면 'core'.
  tier?: 'core' | 'more';
  /** 글자 앞 작은 아이콘(public 경로). */
  icon?: string;
  /** 외부 사이트 링크면 true — <a target="_blank">로 새 탭에서 연다. */
  external?: boolean;
  /** 'service'면 분류 탭 뒤에 구분선을 두고 이어 붙인다. */
  section?: 'news' | 'service';
};

interface HeaderProps {
  tabs: HeaderTab[];
  onSearch: () => void;
  searchOpen?: boolean;
  frosted?: boolean;
}

// 코어 탭은 15~16px대로 키워 존재감을 준다. active 표시는 파란색·굵기이며, 액센트 컬러는 로고 옆 BETA 배지와 같은 파랑(#1d4ed8)이다
// (챗봇 아이콘의 보라(violet-500)와 섞이지 않도록 탭 액센트는 이 하나로만 쓴다). 선택 하단선은 사용하지 않는다.
const TAB_BASE =
  'hdr-tab group relative inline-flex items-center px-2.5 lg:px-3 py-2 text-[14px] transition-colors duration-200 whitespace-nowrap flex-shrink-0';
// 2026-12-16 시안 B(신문 지면 톤) — 파랑 대신 먹색 글자 + 남색 밑줄(활성), 비활성은 따뜻한 회갈색. 밑줄·구분선은 아래 HEADER_CSS의 .hdr-tab 규칙.
const TAB_ACTIVE = 'text-[#1c1a17] font-bold hdr-tab-on';
const TAB_IDLE = 'font-medium text-[#5c554b] hover:text-[#1c1a17]';
const HEADER_INK = '#1c1a17';
const HEADER_ACCENT = '#1f3a5f';
// 모바일 헤더를 쓰는 조건: 폭 1200px 미만(카테고리 9개와 400px 검색창이 나란히 안 들어감) 또는 터치 기기(호버 메뉴를 못 씀).
// CSS 모듈은 이 상수를 못 읽으므로 HeaderSearch.module.css·CategoryHoverMenu.module.css에도 같은 조건이 적혀 있다. 함께 고친다.
const COMPACT_MEDIA = '(max-width: 1199.98px), (hover: none) and (pointer: coarse)';
// 신문 섹션 메뉴 조판: 항목 사이 세로 가는 괘선. 활성 밑줄·호버 배경은 탭마다 두지 않고 nav 안의 .hdr-ink/.hdr-glide 하나씩이 움직인다(useNavFx).
const HEADER_CSS = `
  /* --hdr-brand: 맨 위 '서울경제' 줄의 높이.
     --hdr-mast: 헤더 전체 높이에서 57px를 뺀 값. 헤더 아래에 붙는 다른 화면의 고정 바·목차·앵커가 calc(… + var(--hdr-mast, 0px))로 따른다(헤더가 없으면 0px).
     PC는 68(서울경제) + 54(메뉴 줄) + 1(선) = 123px, 모바일·태블릿은 52 + 56 + 1 = 109px. 높이를 바꿀 때는 두 값과 .hdr-row를 함께 고친다. */
  :root { --hdr-brand: 68px; --hdr-mast: 66px; }
  .hdr-mast { position: relative; display: flex; align-items: flex-end; justify-content: center; height: var(--hdr-brand); }
  .hdr-mast a { display: flex; align-items: flex-end; height: 100%; padding: 0 12px 13px; }
  .hdr-mast a:focus-visible { outline: 2px solid ${HEADER_ACCENT}; outline-offset: -2px; border-radius: 6px; }
  .hdr-mast img { width: auto; height: 31px; }
  /* 로고 줄 오른쪽 끝: (홈이 아니면) 검색창과 로그인. 가운데 로고를 밀지 않게 띄워 둔다. */
  .hdr-tools { position: absolute; inset: 0; margin-inline: auto; padding: 16px clamp(24px, 3.5vw, 44px) 0; align-items: center; justify-content: flex-end; gap: 20px; pointer-events: none; }
  .hdr-tools > * { pointer-events: auto; }
  /* 메뉴 줄(PC). 간격은 글자·아이콘이 보이는 자리 기준이라, 버튼과 탭의 안쪽 여백은 음수 마진으로 상쇄한다. */
  .hdr-row { height: 54px; gap: 40px; }
  /* PC에서는 버튼이 없는 빈 칸이라 앞 간격을 지워 메뉴 끝을 본문 오른쪽 선에 맞춘다. */
  .hdr-actions:not(.is-open) { margin-left: -40px; }
  /* "로그인"(57.7px)이 프로필 버튼(56px)으로 바뀌어도 검색창이 밀리지 않게 자리 폭을 고정한다. */
  .hdr-user { min-width: 58px; justify-content: flex-end; }
  .hdr-user > button { margin-inline: -12px; }
  .hdr-nav { --tab-pad: 12px; flex: 1; justify-content: space-between; margin-inline: calc(-1 * var(--tab-pad)); }
  .hdr-nav .hdr-tab { padding-inline: var(--tab-pad); }
  .hdr-sep { flex: none; align-self: center; width: 1px; height: 14px; background: #d3cbb9; }
  /* 분류와 서비스 사이는 진한 선으로 나눈다. */
  .hdr-sep.is-section { width: 2px; height: 16px; background: ${HEADER_INK}; }
  .hdr-nav .hdr-ico, .hdr-nav .hdr-letter { display: none; }
  @media (max-width: 1259.98px) { .hdr-nav { --tab-pad: 8px; } }
  .hdr-when-wide { display: flex; }
  .hdr-when-compact { display: none; }
  @media ${COMPACT_MEDIA} {
    :root { --hdr-brand: 52px; --hdr-mast: 52px; }
    .hdr-mast img { height: 27px; }
    .hdr-row { height: 56px; padding-bottom: 0; gap: 16px; }
    .hdr-when-wide { display: none; }
    .hdr-when-compact { display: block; }
    .hdr-actions, .hdr-actions:not(.is-open) { margin-left: auto; gap: 8px; }
    .hdr-actions > .hdr-action { margin-inline: 0; }
    .hdr-actions > .hdr-action:last-child { margin-right: -4px; }
  }
  .hdr-paper { background: #f3f2ee; border-bottom: 1px solid #2b2823; box-shadow: 0 2px 0 #f3f2ee, 0 3px 0 #c9c6bd; }
  @media screen and (max-width: 767px) {
    .hdr-paper > .mx-auto { padding-inline: clamp(16px, 5.13vw, 22px) !important; }
  }
  @media ${COMPACT_MEDIA} {
    .hdr-logo, .hdr-paper .hdr-action { min-height: 44px; }
    .hdr-paper .hdr-action { min-width:44px; }
    .hdr-paper .hdr-action svg { margin:auto; }
  }
  .hdr-paper.is-frosted { background: rgba(243,242,238,.94); backdrop-filter: blur(10px); }
  .hdr-nav .hdr-tab { letter-spacing: -.01em; }
  /* 탭 글자는 움직이는 배경(.hdr-glide) 위에 올라온다. 누르는 순간 살짝 눌린다. */
  .hdr-nav .hdr-tab { z-index: 1; transition: color .18s ease, transform .18s cubic-bezier(.2,.8,.2,1); }
  .hdr-nav .hdr-tab:active { transform: scale(.96); }
  .hdr-nav .hdr-tab:focus-visible { outline: 2px solid ${HEADER_ACCENT}; outline-offset: -4px; border-radius: 8px; }
  /* 호버 배경: 종이 위 형광펜처럼 따뜻한 면이 마우스를 따라 탭 사이를 미끄러진다(위치·폭은 JS가 --x/--w로 넣는다). */
  .hdr-glide { position: absolute; z-index: 0; left: 0; top: 50%; height: 34px; margin-top: -17px; width: var(--w, 0px); transform: translateX(var(--x, 0px)); border-radius: 9px;
    background: #e7e1d4; box-shadow: inset 0 0 0 1px rgba(43,40,35,.07); opacity: 0; pointer-events: none;
    transition: opacity .2s ease; }
  .hdr-glide.is-on { opacity: 1; }
  .hdr-glide.is-moving { transition: opacity .2s ease, transform .34s cubic-bezier(.2,.9,.25,1.12), width .34s cubic-bezier(.2,.9,.25,1.12); }
  /* 먹색 밑줄: 하나가 활성 탭에 있다가 마우스를 따라가고, 떼면 제자리로 돌아온다. 페이지를 옮기면 이전 탭 자리에서 새 탭으로 이어서 미끄러진다. */
  .hdr-ink { position: absolute; z-index: 2; left: 0; bottom: 0; height: 2px; width: var(--w, 0px); transform: translateX(var(--x, 0px)); background: ${HEADER_INK}; border-radius: 2px; opacity: 0; pointer-events: none; }
  .hdr-ink.is-on { opacity: 1; }
  .hdr-ink.is-hover { opacity: .45; }
  .hdr-ink.is-moving { transition: opacity .2s ease, transform .42s cubic-bezier(.2,.9,.25,1.08), width .42s cubic-bezier(.2,.9,.25,1.08); }
  /* 탭 아이콘마다 다른 짧은 움직임(마우스를 올릴 때 한 번). */
  .hdr-ico { transform-origin: 50% 80%; }
  .hdr-tab:hover .hdr-ico[data-k="timemachine"] { animation: hdrRewind .7s cubic-bezier(.3,.7,.3,1); }
  .hdr-tab:hover .hdr-ico[data-k="character-chat"] { animation: hdrWaddle .75s ease-in-out; }
  .hdr-tab:hover .hdr-ico[data-k="mylens"] { animation: hdrHop .8s cubic-bezier(.3,.7,.3,1); }
  .hdr-ext { transition: transform .22s cubic-bezier(.2,.8,.2,1), opacity .22s ease; }
  .hdr-tab:hover .hdr-ext { transform: translate(2px,-2px); opacity: 1; }
  @keyframes hdrRewind { 0% { transform: rotate(0) } 35% { transform: rotate(-28deg) scale(1.06) } 70% { transform: rotate(8deg) } 100% { transform: rotate(0) } }
  @keyframes hdrWaddle { 0%,100% { transform: rotate(0) translateY(0) } 20% { transform: rotate(-10deg) translateY(-1px) } 45% { transform: rotate(9deg) translateY(-2px) } 70% { transform: rotate(-5deg) translateY(0) } }
  @keyframes hdrHop { 0%,100% { transform: translateY(0) scale(1,1) } 18% { transform: translateY(0) scale(1.08,.9) } 38% { transform: translateY(-5px) scale(.95,1.06) rotate(-6deg) } 58% { transform: translateY(0) scale(1.06,.94) } 74% { transform: translateY(-2px) rotate(3deg) } }
  /* 모바일 메뉴: 열릴 때 줄이 위에서부터 차례로 내려앉는다. */
  .hdr-row-in { animation: hdrRowIn .36s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i, 0) * 24ms + 40ms); }
  @keyframes hdrRowIn { from { opacity: 0; transform: translateY(-6px) } to { opacity: 1; transform: none } }
  @media (prefers-reduced-motion: reduce) {
    .hdr-glide.is-moving, .hdr-ink.is-moving { transition: opacity .15s ease; }
    .hdr-tab:hover .hdr-ico, .hdr-row-in { animation: none !important; }
    .hdr-nav .hdr-tab:active { transform: none; }
  }
  .hdr-logo { font-family: 'Noto Serif KR', serif; font-weight: 900; letter-spacing: .04em; color: ${HEADER_INK}; }
  .hdr-logo:hover { color: ${HEADER_ACCENT}; }
`;

// "레터" 전용 손그림 아이콘: 크림색 편지지 + 빨간 우체통. 탭에 마우스를 올리면(부모 TAB_BASE의 group-hover) 한 편의 짧은 연출이 나온다:
// 편지가 살짝 움츠렸다가 → 곡선으로 날아가 → 우체통 뚜껑이 열리고 → 편지가 들어가며 → 우체통이 눌렸다 돌아오고 → 깃발이 튀어 오르며 작은 반짝임이 터진다(약 1.25초). 마우스를 떼면 편지가 다시 나타난다.
// 손그림 스트로크 톤(검정 라인, 그라데이션 없음)이고, 색은 따뜻한 크림·코랄·빨강·노랑만 쓴다. 외부 라이브러리 없이 CSS 키프레임만 쓴다.
const LETTER_ICON_CSS = `
  .lt-mb-env, .lt-mb-lid, .lt-mb-box, .lt-mb-flag, .lt-mb-spark { transform-box: fill-box; }
  .lt-mb-env { transform-origin: center; transform: rotate(-5deg); animation: lt-env-back .5s cubic-bezier(.3,1.3,.5,1); }
  .lt-mb-lid { transform-origin: 0% 50%; }
  .lt-mb-box { transform-origin: 50% 100%; }
  .lt-mb-flag { transform-origin: 0% 100%; transform: rotate(62deg); animation: lt-flag-back .35s ease-in; }
  .lt-mb-spark { transform-origin: center; opacity: 0; }
  .group:hover .lt-mb-env { animation: lt-env-go 1.25s cubic-bezier(.45,.05,.35,1) forwards; }
  .group:hover .lt-mb-lid { animation: lt-lid 1.25s ease-in-out; }
  .group:hover .lt-mb-box { animation: lt-box 1.25s ease-out; }
  .group:hover .lt-mb-flag { animation: lt-flag 1.25s cubic-bezier(.3,1.5,.5,1) forwards; }
  .group:hover .lt-mb-spark { animation: lt-spark 1.25s ease-out; }
  @keyframes lt-env-back { 0% { opacity: 0; transform: translate(6px,-2px) rotate(-5deg) scale(.6); } 100% { opacity: 1; transform: rotate(-5deg); } }
  @keyframes lt-env-go {
    0% { transform: translate(0,0) rotate(-5deg) scale(1); opacity: 1; }
    12% { transform: translate(-1.6px,1.2px) rotate(-12deg) scale(1); }
    40% { transform: translate(10px,-9px) rotate(-18deg) scale(.95); }
    66% { transform: translate(22px,-8px) rotate(-8deg) scale(.8); }
    82% { transform: translate(25px,-1px) rotate(0deg) scale(.62); opacity: 1; }
    96% { transform: translate(25px,5px) rotate(0deg) scale(.5); opacity: 0; }
    100% { transform: translate(25px,5px) rotate(0deg) scale(.5); opacity: 0; }
  }
  @keyframes lt-lid { 0%, 28% { transform: rotate(0deg); } 42%, 80% { transform: rotate(-72deg); } 90% { transform: rotate(5deg); } 100% { transform: rotate(0deg); } }
  @keyframes lt-box { 0%, 84% { transform: scale(1,1); } 88% { transform: scale(1.08,.9); } 94% { transform: scale(.97,1.04); } 100% { transform: scale(1,1); } }
  @keyframes lt-flag-back { 0% { transform: rotate(0deg); } 100% { transform: rotate(62deg); } }
  @keyframes lt-flag { 0%, 84% { transform: rotate(62deg); } 92% { transform: rotate(-14deg); } 100% { transform: rotate(0deg); } }
  @keyframes lt-spark { 0%, 84% { opacity: 0; transform: scale(.2); } 90% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.5); } }
  @media (prefers-reduced-motion: reduce) {
    .lt-mb-env, .lt-mb-flag { animation: none !important; }
    .group:hover .lt-mb-env, .group:hover .lt-mb-lid, .group:hover .lt-mb-box, .group:hover .lt-mb-flag, .group:hover .lt-mb-spark { animation: none !important; }
  }
`;
function LetterMailboxIcon({ className }: { className?: string }) {
  const ink = '#1a1a1a';
  const red = '#e8604c';
  return (
    <>
      <style>{LETTER_ICON_CSS}</style>
      <svg viewBox="0 0 50 28" fill="none" className={className} aria-hidden>
        {/* 편지지(우체통 뒤에 그려서, 다가가면 우체통에 가려지며 들어가는 것처럼 보인다) */}
        <g className="lt-mb-env">
          <path d="M3 9.2 Q12 8.2 21 9 L20.6 22 Q12 22.9 3.4 22.2 Z" fill="#fff3d4" stroke={ink} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
          <path d="M3.5 9.7 Q12 17.4 20.5 9.5" stroke="#e8735a" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3.6 21.8 L10 15.6 M20.4 21.6 L14 15.6" stroke={ink} strokeWidth={0.9} strokeLinecap="round" opacity={0.45} />
          <circle cx="12" cy="15.6" r="1.9" fill="#e8735a" />
          <path d="M11.3 15 Q11.6 14.5 12.2 14.4" stroke="#fff" strokeWidth={0.7} strokeLinecap="round" opacity={0.85} />
        </g>
        {/* 우체통 */}
        <g className="lt-mb-box">
          <ellipse cx="37.6" cy="26.3" rx="8.6" ry="1.2" fill={ink} opacity={0.12} />
          <path d="M33.6 23 V26 M42.2 23 V26" stroke={ink} strokeWidth={1.5} strokeLinecap="round" />
          <path d="M30.2 23.4 L30 12 Q30 6.6 37.6 6.6 Q45.2 6.6 45 12 L44.8 23.4 Z" fill={red} stroke={ink} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
          <path d="M41.2 7.3 Q44.8 8.3 45 12 L44.8 23.2 H41.4 Z" fill="#c9422f" />
          <path d="M32.4 10.6 Q32.6 8.6 34.4 7.9" stroke="#fff" strokeWidth={1} strokeLinecap="round" opacity={0.8} />
          <path d="M32.4 13 Q37.6 12 42.8 13 L42.8 14.7 Q37.6 13.7 32.4 14.7 Z" fill={ink} />
          <g className="lt-mb-lid">
            <path d="M31.8 12.5 Q37.6 11.3 43.4 12.5 L43.4 15 Q37.6 13.8 31.8 15 Z" fill="#f08472" stroke={ink} strokeWidth={1.3} strokeLinejoin="round" />
          </g>
          <path d="M33.4 17.6 H41.8 V21 H33.4 Z" fill="#fff3d4" stroke={ink} strokeWidth={1} strokeLinejoin="round" />
          <path d="M35.2 19.3 H40" stroke="#e8735a" strokeWidth={1} strokeLinecap="round" />
          <path d="M29 23.7 Q37.5 24.3 46 23.7" stroke={ink} strokeWidth={1.5} strokeLinecap="round" />
        </g>
        <g className="lt-mb-flag">
          <path d="M45 14.8 L48.4 15 L48.3 10.8 L45 11.2" fill="#f6c453" stroke={ink} strokeWidth={1.2} strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {/* 투입 직후 터지는 작은 반짝임 */}
        <g className="lt-mb-spark">
          <path d="M37.6 2.2 V4.4 M33.4 3.4 L34.7 5 M41.8 3.4 L40.5 5" stroke="#f6c453" strokeWidth={1.4} strokeLinecap="round" />
        </g>
      </svg>
    </>
  );
}

const INK_FROM_KEY = 'hdr-ink-from';

function activeKeyOf(tabs: HeaderTab[]): string | undefined {
  return tabs.find((t) => t.active && t.tier !== 'more')?.key;
}

/**
 * 데스크톱 탭 줄의 움직임: 호버 배경(.hdr-glide)과 먹색 밑줄(.hdr-ink).
 * 위치는 CSS 변수(--x/--w)로만 바꿔 React 렌더 없이 transform/width 전환만 일어난다.
 * - 처음 들어올 때는 전환 없이 그 자리에 나타나고(이전 위치에서 날아오는 깜빡임 방지), 그다음부터 미끄러진다.
 * - 탭을 누르면 지금 밑줄 위치를 sessionStorage에 남기고, 새 페이지의 헤더가 그 자리에서 새 활성 탭으로 이어서 움직인다.
 */
function useNavFx(navRef: React.RefObject<HTMLElement | null>, activeKey: string | undefined) {
  const glideRef = useRef<HTMLSpanElement>(null);
  const inkRef = useRef<HTMLSpanElement>(null);

  const rectOf = useCallback((el: HTMLElement) => {
    const inset = el.offsetWidth > 60 ? 4 : 3;
    return { x: el.offsetLeft + inset, w: el.offsetWidth - inset * 2 };
  }, []);
  const place = (node: HTMLElement | null, r: { x: number; w: number }) => {
    if (!node) return;
    node.style.setProperty('--x', `${r.x}px`);
    node.style.setProperty('--w', `${r.w}px`);
  };
  const activeEl = useCallback(
    () => navRef.current?.querySelector<HTMLElement>('.hdr-tab[aria-current="page"]') ?? null,
    [navRef],
  );
  const inkHome = useCallback(() => {
    const ink = inkRef.current;
    const el = activeEl();
    if (!ink) return;
    ink.classList.remove('is-hover');
    if (el) {
      const r = rectOf(el);
      place(ink, { x: r.x + 8, w: r.w - 16 });
      ink.classList.add('is-on');
    } else {
      ink.classList.remove('is-on');
    }
  }, [activeEl, rectOf]);

  // 처음 그릴 때와 활성 탭이 바뀔 때: 밑줄을 활성 탭에 둔다. 이전 페이지에서 넘어온 위치가 있으면 거기서부터 미끄러진다.
  useEffect(() => {
    const ink = inkRef.current;
    if (!ink) return;
    let from: { x: number; w: number } | null = null;
    try {
      const raw = sessionStorage.getItem(INK_FROM_KEY);
      if (raw) from = JSON.parse(raw);
      sessionStorage.removeItem(INK_FROM_KEY);
    } catch { /* noop */ }
    ink.classList.remove('is-moving');
    if (from && activeEl()) {
      place(ink, from);
      ink.classList.add('is-on');
      // 시작 위치가 먼저 그려진 다음 프레임에 전환을 켠다.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        ink.classList.add('is-moving');
        inkHome();
      }));
    } else {
      inkHome();
      requestAnimationFrame(() => ink.classList.add('is-moving'));
    }
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => inkHome());
    ro.observe(nav);
    return () => ro.disconnect();
  }, [activeKey, activeEl, inkHome, navRef]);

  const onOver = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const tab = (e.target as HTMLElement).closest<HTMLElement>('.hdr-tab');
    const glide = glideRef.current;
    const ink = inkRef.current;
    if (!tab || !glide) return;
    const r = rectOf(tab);
    if (!glide.classList.contains('is-on')) {
      glide.classList.remove('is-moving');
      place(glide, r);
      // 위치가 먼저 적용되도록 강제 reflow 후 전환을 켠다.
      void glide.offsetWidth;
      glide.classList.add('is-on', 'is-moving');
    } else {
      place(glide, r);
    }
    if (ink) {
      place(ink, { x: r.x + 8, w: r.w - 16 });
      ink.classList.add('is-on');
      ink.classList.toggle('is-hover', tab.getAttribute('aria-current') !== 'page');
    }
  }, [rectOf]);

  const onLeave = useCallback(() => {
    glideRef.current?.classList.remove('is-on');
    inkHome();
  }, [inkHome]);

  const onClick = useCallback((e: React.MouseEvent) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>('.hdr-tab');
    if (!tab || tab.getAttribute('target') === '_blank') return;
    const el = activeEl();
    if (!el || el === tab) return;
    const r = rectOf(el);
    try { sessionStorage.setItem(INK_FROM_KEY, JSON.stringify({ x: r.x + 8, w: r.w - 16 })); } catch { /* noop */ }
  }, [activeEl, rectOf]);

  return { glideRef, inkRef, onOver, onLeave, onClick };
}

function TabLabel({ tab }: { tab: HeaderTab }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-grid">
        <span className="col-start-1 row-start-1">{tab.label}</span>
        <span aria-hidden className="col-start-1 row-start-1 invisible font-bold">{tab.label}</span>
      </span>
      {tab.icon && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={tab.icon} alt="" width={20} height={20} draggable={false} data-k={tab.key} className="hdr-ico w-[20px] h-[20px] flex-shrink-0 -mt-px" />
      )}
      {tab.external && (
        <svg aria-hidden viewBox="0 0 12 12" width={10} height={10} className="hdr-ext flex-shrink-0 opacity-60" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 2h6v6M10 2 3 9" />
        </svg>
      )}
      {tab.key === 'letter' && <LetterMailboxIcon className="hdr-letter w-[40px] h-[22px] flex-shrink-0 -mt-px" />}
    </span>
  );
}

function DesktopTab({ tab }: { tab: HeaderTab }) {
  const router = useRouter();
  const cls = `${TAB_BASE} ${tab.active ? TAB_ACTIVE : TAB_IDLE}`;
  const href = tab.href;
  // hover/touch 시점에 router.prefetch — viewport 자동 prefetch 위에
  // 강한 의도 신호로 청크/RSC 가 더 빨리 따뜻해진다.
  const warm = () => {
    try { router.prefetch(href); } catch { /* noop */ }
  };
  if (tab.key === "mylens") return <a href={href} className={cls}><TabLabel tab={tab} /></a>;
  if (tab.external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        <TabLabel tab={tab} />
      </a>
    );
  }
  return (
    <Link
      href={href}
      aria-current={tab.active ? 'page' : undefined}
      className={cls}
      onMouseEnter={warm}
      onFocus={warm}
      onTouchStart={warm}
    >
      <TabLabel tab={tab} />
    </Link>
  );
}

function MobileDrawer({
  tabs,
  onClose,
}: {
  tabs: HeaderTab[];
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 포털은 클라이언트 마운트 후 1회만(SSR/정적 export 가드)
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!mounted) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    const compact = window.matchMedia(COMPACT_MEDIA);
    const closeOnDesktop = () => { if (!compact.matches) onClose(); };
    compact.addEventListener('change', closeOnDesktop);
    closeOnDesktop();
    return () => {
      compact.removeEventListener('change', closeOnDesktop);
      dialog.close();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [mounted, onClose]);
  if (!mounted) return null;

  const rowCls =
    'w-full text-left flex items-center gap-2 px-5 py-4 text-[16px] rounded-xl transition-colors';

  return createPortal(
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      onKeyDown={trapDialogTab}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="hdr-drawer"
      style={{ position: 'fixed', inset: 0, zIndex: 200, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', margin: 0, padding: 0, border: 0, background: 'transparent', color: 'inherit' }}
      aria-modal="true"
      aria-label="메뉴"
    >
      <div
        onClick={onClose}
        style={{ position: 'absolute', inset: 0, background: 'rgba(17,17,17,0.35)' }}
      />
      <div
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          height: '100%',
          width: 'min(75vw, 320px)',
          background: '#fff',
          boxShadow: '-12px 0 40px -16px rgba(0,0,0,0.25)',
          display: 'flex',
          flexDirection: 'column',
          animation: 'hdr-slide 220ms cubic-bezier(.22,1,.36,1) both',
        }}
      >
        <style>{`.hdr-drawer::backdrop { background: transparent; } @keyframes hdr-slide{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
        <div className="flex items-center justify-between px-5 h-[56px] border-b border-gray-100">
          <span className="text-[15px] font-bold text-gray-900">메뉴</span>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="inline-flex min-h-11 min-w-11 items-center justify-center -mr-2 text-gray-500 hover:text-gray-900"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {/* 로그인. 데스크톱은 헤더 우측 UserMenu가 상시 보이지만 모바일은 그 자리가 숨겨져(hdr-when-wide) 있으므로, 드로어 최상단에 같은 UserMenu를 재사용한다. */}
        <div className="px-5 py-3 border-b border-gray-100">
          <UserMenu />
        </div>
        <nav className="flex-1 overflow-y-auto p-3 flex flex-col gap-1">
          {tabs.map((tab, i) => {
            const cls = `${rowCls} ${tab.active ? TAB_ACTIVE : 'font-semibold text-gray-600 hover:text-gray-900'}`;
            // 메뉴 닫기를 다음 frame 으로 미뤄 Link 의 navigation 이 먼저 commit 되도록.
            // (동기로 close 하면 panel unmount → navigation race cancel 가능)
            const deferClose = () => requestAnimationFrame(onClose);
            const rowStyle = { '--i': i } as React.CSSProperties;
            const row = tab.key === "mylens" ? (
              <a href={tab.href} onClick={deferClose} className={`${cls} hdr-row-in`} style={rowStyle}><TabLabel tab={tab} /></a>
            ) : tab.external ? (
              <a href={tab.href} target="_blank" rel="noopener noreferrer" onClick={deferClose} className={`${cls} hdr-row-in`} style={rowStyle}>
                <TabLabel tab={tab} />
              </a>
            ) : (
              <Link href={tab.href} onClick={deferClose} className={`${cls} hdr-row-in`} style={rowStyle} aria-current={tab.active ? 'page' : undefined}>
                <TabLabel tab={tab} />
              </Link>
            );
            return (
              <Fragment key={tab.key}>{row}</Fragment>
            );
          })}
        </nav>
      </div>
    </dialog>,
    document.body,
  );
}

export function Header({ tabs, onSearch, searchOpen = false, frosted }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const hover = useCategoryHover();
  // 데스크톱 1차 줄에는 tier:'more'(타임라인·게임) 탭도 두지 않는다("더보기" 드롭다운은 2026-10-11 삭제). 모바일 드로어에는 보여준다.
  const primaryTabs = tabs.filter((t) => t.tier !== 'more');
  const primaryNavRef = useRef<HTMLElement>(null);
  const { glideRef: navGlideRef, inkRef: navInkRef, onOver: onNavOver, onLeave: onNavLeave, onClick: onNavClick } = useNavFx(primaryNavRef, activeKeyOf(primaryTabs));
  const activeKey = primaryTabs.find((tab) => tab.active)?.key;
  useEffect(() => {
    const nav = primaryNavRef.current;
    if (!nav) return;
    const revealActive = () => {
      if (!nav.clientWidth) return;
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) return;
      const parent = nav.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.left < parent.left) nav.scrollLeft += item.left - parent.left;
      else if (item.right > parent.right) nav.scrollLeft += item.right - parent.right;
    };
    revealActive();
    const observer = new ResizeObserver(revealActive);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [activeKey]);

  const logoCls =
    'hdr-logo text-[20px] flex-shrink-0 transition-colors duration-200 inline-flex items-center gap-2';
  return (
    <header
      className={`hdr-paper sticky top-0 z-[100]${frosted ? ' is-frosted' : ''}`}
      onPointerMove={hover.onPointerMove}
      onPointerLeave={hover.onPointerLeave}
    >
      <style>{HEADER_CSS}</style>
      {/* 서울경제 본지 사이트의 로고 원본(글꼴이 아니라 그림이다). LENS 제호와 똑같이 홈으로 간다. */}
      <div className="hdr-mast">
        <Link href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sedaily-logo.svg" alt="서울경제" width={141} height={36} draggable={false} />
        </Link>
        <div className="hdr-tools hdr-when-wide" style={{ maxWidth: 1320 }}>
          <HeaderSearch />
          {/* 로그인 / 사용자 메뉴 — 미로그인 시 '로그인' 버튼, 로그인 시 드롭다운 */}
          <div className="hdr-user hdr-when-wide items-center">
            <UserMenu />
          </div>
        </div>
      </div>
      {/* 페이지가 바뀌어도 브랜드·주요 서비스 탭·검색의 위치를 유지한다. */}
      <div className="mx-auto" style={{ maxWidth: 1320, paddingInline: 'clamp(24px, 3.5vw, 44px)' }}>
        <div className="hdr-row flex items-center">
          <Link href="/" className={logoCls}>
            {/* 2026-12-16 — 'AI' 표기와 Beta 딱지를 떼고 제호를 LENS로 통일(사용자 결정). */}
            <span>LENS</span>
          </Link>

          {/* 공통 탐색을 유지하고 현재 탭은 파랑·굵기로 표시한다. */}
          <nav
            ref={primaryNavRef}
            aria-label="주요 서비스"
            className="hdr-nav hdr-when-wide relative min-w-0 items-stretch self-stretch overflow-x-auto scrollbar-hide"
            onPointerOver={onNavOver}
            onPointerLeave={onNavLeave}
            onClickCapture={(e) => { onNavClick(e); hover.dismiss(); }}
          >
              <span ref={navGlideRef} aria-hidden className="hdr-glide" />
              <span ref={navInkRef} aria-hidden className="hdr-ink" />
              {primaryTabs.map((tab, i) => (
                <Fragment key={tab.key}>
                  {i > 0 && <span aria-hidden className={`hdr-sep${tab.section === 'service' && primaryTabs[i - 1].section !== 'service' ? ' is-section' : ''}`} />}
                  <DesktopTab tab={tab} />
                </Fragment>
              ))}
          </nav>

          <div className={`hdr-actions${searchOpen ? ' is-open' : ''} flex items-center flex-shrink-0`}>
            {/* 검색창이 없는 모바일·태블릿 헤더의 검색 버튼. 클릭하면 검색 패널(SearchOverlay)이 뜬다. 열린 채 창을 넓혀도 닫을 수 있게 열린 동안은 남긴다. */}
            <button
              onClick={() => { hover.dismiss(); onSearch(); }}
              onPointerEnter={prefetchSearchIndex}
              onFocus={prefetchSearchIndex}
              onTouchStart={prefetchSearchIndex}
              className={`hdr-action p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors${searchOpen ? '' : ' hdr-when-compact'}`}
              data-search-toggle
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-label={searchOpen ? '검색 닫기' : '검색'}
              title={searchOpen ? '검색 닫기' : '검색'}
            >
              {searchOpen ? (
                <svg className="w-[22px] h-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              ) : (
                <svg className="w-[22px] h-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="M16 16 20.5 20.5" />
                </svg>
              )}
            </button>
            {/* '둘러보기'(서비스 소개) 상시 링크는 두지 않는다. /onboarding 랜딩은 외부 유입 경로로만 쓴다. */}
            <button
              onClick={() => setMenuOpen(true)}
              className="hdr-action hdr-when-compact p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
              aria-label="메뉴 열기"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {hover.open && !searchOpen && <CategoryHoverMenu onSelect={hover.dismiss} />}
      {menuOpen && <MobileDrawer tabs={tabs} onClose={closeMenu} />}
    </header>
  );
}
