'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link, { useLinkStatus } from 'next/link';
import { ThemeButton } from '@/shared/ui/theme/ThemeButton';
import { UserMenu } from '@/features/auth';
import { prefetchSearchIndex } from '@/shared/lib/search/searchIndex';
import { CategoryHoverMenu, useCategoryHover } from './CategoryHoverMenu';
import { HeaderSearch } from './HeaderSearch';
import { LensMast } from './LensMast';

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
  /** 홈에서만 켠다. LENS 제호의 하루 한 번 움직임(LensMast). */
  intro?: boolean;
}

// 코어 탭은 15~16px대로 키워 존재감을 준다. active 표시는 파란색·굵기이며, 액센트 컬러는 로고 옆 BETA 배지와 같은 파랑(#1d4ed8)이다
// (챗봇 아이콘의 보라(violet-500)와 섞이지 않도록 탭 액센트는 이 하나로만 쓴다). 선택 하단선은 사용하지 않는다.
const TAB_BASE =
  'hdr-tab group relative inline-flex items-center px-2.5 lg:px-3 py-2 text-[14px] transition-colors duration-200 whitespace-nowrap flex-shrink-0';
// 2026-12-16 시안 B(신문 지면 톤) — 파랑 대신 먹색 글자 + 남색 밑줄(활성), 비활성은 따뜻한 회갈색. 밑줄·구분선은 아래 HEADER_CSS의 .hdr-tab 규칙.
const TAB_ACTIVE = 'text-[#1c1a17] font-bold hdr-tab-on';
const TAB_IDLE = 'font-medium text-[#5c554b] hover:text-[#1c1a17]';
const HEADER_INK = 'var(--lens-ink, #1c1a17)';
const HEADER_ACCENT = '#1f3a5f';
// 모바일 헤더를 쓰는 조건: 폭 1200px 미만(카테고리 9개와 400px 검색창이 나란히 안 들어감) 또는 터치 기기(호버 메뉴를 못 씀).
// CSS 모듈은 이 상수를 못 읽으므로 HeaderSearch.module.css·CategoryHoverMenu.module.css에도 같은 조건이 적혀 있다. 함께 고친다.
const COMPACT_MEDIA = '(max-width: 1199.98px), (hover: none) and (pointer: coarse)';
// 신문 섹션 메뉴 조판: 항목 사이 세로 가는 괘선. 활성 밑줄·호버 배경은 탭마다 두지 않고 nav 안의 .hdr-ink/.hdr-glide 하나씩이 움직인다(useNavFx).
const HEADER_CSS = `
  /* --hdr-brand: 맨 위 'LENS' 줄의 높이.
     --hdr-mast: 헤더 전체 높이에서 57px를 뺀 값. 헤더 아래에 붙는 다른 화면의 고정 바·목차·앵커가 calc(… + var(--hdr-mast, 0px))로 따른다(헤더가 없으면 0px).
     PC는 68(LENS) + 54(메뉴 줄) + 1(선) = 123px, 모바일·태블릿은 52 + 56 + 1 = 109px. 높이를 바꿀 때는 두 값과 .hdr-row를 함께 고친다. */
  :root { --lens-header-height: calc(57px + var(--hdr-mast)); --hdr-brand: 68px; --hdr-mast: 66px; }
  .hdr-mast { position: relative; display: flex; align-items: flex-end; justify-content: center; height: var(--hdr-brand); }
  .hdr-mast > a { display: flex; align-items: flex-end; height: 100%; padding: 0 12px 13px; }
  .hdr-mast > a:hover { opacity: 1; }
  .hdr-mast > a:focus-visible { outline: 2px solid ${HEADER_ACCENT}; outline-offset: -2px; border-radius: 6px; }
  /* 아이콘 폭만큼 왼쪽을 음수로 당겨, 아이콘을 뺀 LENS 글자가 화면 한가운데에 온다. */
  .hdr-favicon {
    border-radius: 50%;
    background:
      linear-gradient(white,white) center / 100% 6% no-repeat,
      linear-gradient(white,white) center / 6% 100% no-repeat,
      conic-gradient(#ef4444 25%, #f59e0b 0 50%, #10b981 0 75%, #3b82f6 0);
    position: relative; z-index: 1; width: 34px; height: 34px; margin: 0 10px 0 -44px; }
  .hdr-wordmark { font: 700 44px/.8 Georgia, 'Times New Roman', serif; letter-spacing: -.055em; padding-right: .055em; color: ${HEADER_INK}; }
  /* 제호가 움직일 때만 보이는 소개 문구. 자리를 차지하지 않게 띄워 둔다. */
  .hdr-line { position: absolute; left: 0; bottom: 17px; visibility: hidden; color: ${HEADER_INK}; font: 900 24px/26px Georgia, 'Noto Serif KR', serif; letter-spacing: -.055em; white-space: nowrap; pointer-events: none; }
  /* 로고 줄 오른쪽 끝: (홈이 아니면) 검색창과 로그인. 가운데 로고를 밀지 않게 띄워 둔다. */
  .hdr-content { width: calc(100% - 2 * var(--lens-content-gutter)); max-width: var(--lens-content-width); margin-inline: auto; }
  .hdr-tools { position: absolute; inset: 0; padding-top: 16px; align-items: center; justify-content: flex-end; gap: 20px; pointer-events: none; }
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
  .hdr-sep { flex: none; align-self: center; width: 1px; height: 14px; background: #d3d5da; }
  /* 분류와 서비스 사이는 진한 선으로 나눈다. */
  .hdr-sep.is-section { width: 2px; height: 16px; background: ${HEADER_INK}; }
  @media (max-width: 1259.98px) { .hdr-nav { --tab-pad: 8px; } }
  .hdr-when-wide { display: flex; }
  .hdr-when-compact { display: none; }
  @media ${COMPACT_MEDIA} {
    :root { --hdr-brand: 52px; --hdr-mast: 52px; }
    .hdr-favicon { width: 28px; height: 28px; margin: 0 8px 0 -36px; }
    .hdr-wordmark { font-size: 36px; }
    .hdr-line { bottom: 14px; font-size: 19px; }
    .hdr-row { height: 56px; padding-bottom: 0; gap: 16px; }
    .hdr-when-wide { display: none; }
    .hdr-when-compact { display: block; }
    .hdr-actions, .hdr-actions:not(.is-open) { margin-left: auto; gap: 8px; }
    .hdr-actions > .hdr-action { margin-inline: 0; }
    .hdr-actions > .hdr-action:last-child { margin-right: -4px; }
  }
  .hdr-pending { position:absolute; inset:auto 8px 0; height:3px; background:#1d4ed8; }
  .hdr-tab:has(.hdr-pending) { color:#1d4ed8; }
  .hdr-paper { background: #fff; border-bottom: 1px solid #2b2823; box-shadow: 0 2px 0 #fff, 0 3px 0 #d3d5da; }
  @media ${COMPACT_MEDIA} {
    .hdr-logo, .hdr-paper .hdr-action { min-height: 44px; }
    .hdr-paper .hdr-action { min-width:44px; }
    .hdr-paper .hdr-action svg { margin:auto; }
  }
  .hdr-paper.is-frosted { background: rgba(255,255,255,.94); backdrop-filter: blur(10px); }
  .hdr-nav .hdr-tab { letter-spacing: -.01em; }
  /* 탭 글자는 움직이는 배경(.hdr-glide) 위에 올라온다. 누르는 순간 살짝 눌린다. */
  .hdr-nav .hdr-tab { z-index: 1; transition: color .18s ease, transform .18s cubic-bezier(.2,.8,.2,1); }
  .hdr-nav .hdr-tab:active { transform: scale(.96); }
  .hdr-nav .hdr-tab:focus-visible { outline: 2px solid ${HEADER_ACCENT}; outline-offset: -4px; border-radius: 8px; }
  /* 호버 배경: 옅은 회색 면이 마우스를 따라 탭 사이를 미끄러진다(위치·폭은 JS가 --x/--w로 넣는다). */
  .hdr-glide { position: absolute; z-index: 0; left: 0; top: 50%; height: 34px; margin-top: -17px; width: var(--w, 0px); transform: translateX(var(--x, 0px)); border-radius: 9px;
    background: #f1f3f6; box-shadow: inset 0 0 0 1px rgba(20,30,50,.05); opacity: 0; pointer-events: none;
    transition: opacity .2s ease; }
  .hdr-glide.is-on { opacity: 1; }
  .hdr-glide.is-moving { transition: opacity .2s ease, transform .34s cubic-bezier(.2,.9,.25,1.12), width .34s cubic-bezier(.2,.9,.25,1.12); }
  /* 먹색 밑줄: 하나가 활성 탭에 있다가 마우스를 따라가고, 떼면 제자리로 돌아온다. 페이지를 옮기면 이전 탭 자리에서 새 탭으로 이어서 미끄러진다. */
  .hdr-ink { position: absolute; z-index: 2; left: 0; bottom: 0; height: 2px; width: var(--w, 0px); transform: translateX(var(--x, 0px)); background: ${HEADER_INK}; border-radius: 2px; opacity: 0; pointer-events: none; }
  .hdr-ink.is-on { opacity: 1; }
  .hdr-ink.is-hover { opacity: .45; }
  .hdr-ink.is-moving { transition: opacity .2s ease, transform .42s cubic-bezier(.2,.9,.25,1.08), width .42s cubic-bezier(.2,.9,.25,1.08); }
  .hdr-ext { transition: transform .22s cubic-bezier(.2,.8,.2,1), opacity .22s ease; }
  .hdr-tab:hover .hdr-ext { transform: translate(2px,-2px); opacity: 1; }
  /* 모바일 메뉴: 열릴 때 줄이 위에서부터 차례로 내려앉는다. */
  .hdr-row-in { animation: hdrRowIn .36s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i, 0) * 24ms + 40ms); }
  @keyframes hdrRowIn { from { opacity: 0; transform: translateY(-6px) } to { opacity: 1; transform: none } }
  @media (prefers-reduced-motion: reduce) {
    .hdr-glide.is-moving, .hdr-ink.is-moving { transition: opacity .15s ease; }
    .hdr-row-in { animation: none !important; }
    .hdr-nav .hdr-tab:active { transform: none; }
  }
  .hdr-logo:focus-visible { outline: 2px solid ${HEADER_ACCENT}; outline-offset: 3px; border-radius: 4px; }
  .hdr-symbol { width: auto; height: 24px; }
  .hdr-sedaily { width: auto; height: 20px; }
  .hdr-logo:hover { opacity: .72; }
`;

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
      {tab.external && (
        <svg aria-hidden viewBox="0 0 12 12" width={10} height={10} className="hdr-ext flex-shrink-0 opacity-60" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 2h6v6M10 2 3 9" />
        </svg>
      )}
    </span>
  );
}

function NavigationStatus() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="hdr-pending"><span className="sr-only">이동 중</span></span> : null;
}

function DesktopTab({ tab }: { tab: HeaderTab }) {
  const cls = `${TAB_BASE} ${tab.active ? TAB_ACTIVE : TAB_IDLE}`;
  const href = tab.href;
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
    >
      <TabLabel tab={tab} />
      <NavigationStatus />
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
          background: 'var(--color-bg)',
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
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <UserMenu />
          <ThemeButton />
        </div>
        <nav className="flex-1 overflow-y-auto p-3 flex flex-col gap-1">
          {tabs.map((tab, i) => {
            const cls = `${rowCls} ${tab.active ? TAB_ACTIVE : 'font-semibold text-gray-600 hover:text-gray-900'}`;
            // 메뉴 닫기를 다음 frame 으로 미뤄 Link 의 navigation 이 먼저 commit 되도록.
            // (동기로 close 하면 panel unmount → navigation race cancel 가능)
            const deferClose = () => requestAnimationFrame(onClose);
            const rowStyle = { '--i': i } as React.CSSProperties;
            const row = tab.external ? (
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

export function Header({ tabs, onSearch, searchOpen = false, frosted, intro }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const hover = useCategoryHover();
  // 데스크톱 1차 줄에는 tier:'more'(타임라인·게임) 탭도 두지 않는다("더보기" 드롭다운은 2026-10-11 삭제). 모바일 드로어에는 보여준다.
  const primaryTabs = tabs.filter((t) => t.tier !== 'more');
  const primaryNavRef = useRef<HTMLElement>(null);
  const activeKey = activeKeyOf(primaryTabs);
  const { glideRef: navGlideRef, inkRef: navInkRef, onOver: onNavOver, onLeave: onNavLeave, onClick: onNavClick } = useNavFx(primaryNavRef, activeKey);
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
    'hdr-logo flex-shrink-0 transition-opacity duration-200 inline-flex items-center gap-2';
  return (
    <header
      className={`hdr-paper sticky top-0 z-[100]${frosted ? ' is-frosted' : ''}`}
      onPointerMove={hover.onPointerMove}
      onPointerLeave={hover.onPointerLeave}
    >
      <style>{HEADER_CSS}</style>
      {/* 큰 LENS 제호. 누르면 홈으로 간다. */}
      <div className="hdr-mast">
        <LensMast intro={intro} />
        <div className="hdr-content hdr-tools hdr-when-wide">
          <ThemeButton compact />
          <HeaderSearch />
          {/* 로그인 / 사용자 메뉴 — 미로그인 시 '로그인' 버튼, 로그인 시 드롭다운 */}
          <div className="hdr-user hdr-when-wide items-center">
            <UserMenu />
          </div>
        </div>
      </div>
      {/* 페이지가 바뀌어도 브랜드·주요 서비스 탭·검색의 위치를 유지한다. */}
      <div className="hdr-content">
        <div className="hdr-row flex items-center">
          {/* 서울경제신문 본사이트로 나가는 로고(대표 로고 + 글자 로고, 둘 다 sedaily.com 원본 그림). 새 탭으로 연다. */}
          <a href="https://www.sedaily.com" target="_blank" rel="noopener noreferrer" className={logoCls} aria-label="서울경제신문 사이트(새 탭)">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sedaily-symbol.png" alt="" width={127} height={228} draggable={false} className="hdr-symbol" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sedaily-logo.svg" alt="" width={141} height={36} draggable={false} className="hdr-sedaily" />
          </a>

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
