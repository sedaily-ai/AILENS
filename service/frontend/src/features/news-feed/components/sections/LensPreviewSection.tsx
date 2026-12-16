'use client';

import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { displayHeadline } from '@ailens/domain';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, ChevronLeft, ChevronRight, Headphones, Image as ImageIcon, Video } from 'lucide-react';
import { fetchLensPosts, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { kstDateTimeLabel } from '@/shared/lib/date/date';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import { lensPath } from '@ailens/domain';
import dynamic from 'next/dynamic';
import { useServerSeededList } from '@/shared/hooks/useServerSeededList';

// 안내 모달은 칩을 눌렀을 때만 필요하므로 첫 화면 번들에서 제외하고 눌렀을 때 불러온다. 포털 UI라 서버 렌더에 없으므로 ssr: false.
const LensFormatGuide = dynamic(() => import('@/features/news-feed/components/cards/LensFormatGuide').then((m) => m.LensFormatGuide), { ssr: false });

// 형식 타일 아이콘은 lensPerspectives.ts의 p.icon(lucide-react)을 사용한다. 절제된 에디토리얼 톤에 맞춰 획 굵기가 일정한 미니멀 라인 아이콘으로 통일한다.
//
// 가이드 자동 노출 여부는 localStorage 플래그 하나로 기기에 기록한다(서버 저장 불필요).
const GUIDE_SEEN_KEY = 'ailens-lens-format-guide-seen';

// 헤더의 네 칩 — 순서는 lensPerspectives(레터·웹툰·팟캐스트·영상)와 같고, 라벨은 "무엇을 하는지"로 짧게 쓴다.
const WAYS = [
  { label: '읽기', full: '레터', icon: BookOpen },
  { label: '웹툰', full: '웹툰', icon: ImageIcon },
  { label: '듣기', full: '팟캐스트', icon: Headphones },
  { label: '영상', full: '영상', icon: Video },
] as const;


// 지면 팔레트(2026-12-16 시안 B "모던 프리미엄 지면") — 미색 종이 + 먹색 잉크 + 짙은 남색 강조 하나.
// 차가운 Tailwind 회색(#6b7280 등)과 CI 파랑을 지면 안에서 걷어내 색온도를 따뜻한 쪽으로 통일한다.
const PAPER_BASE = {
  bg: '#f5f1e8', // 신문 용지(미색)
  edge: '#dcd4c3', // 지면 테두리
  ink: '#1c1a17', // 먹색 본문·제목
  inkSoft: '#4a443b', // 요약문
  meta: '#8a8172', // 날짜·보조 정보
  rule: '#2b2823', // 굵은 괘선
  hair: '#d3cbb9', // 가는 괘선
  accent: '#1f3a5f', // 남색 강조(지면명·호버)
  brand: '#1d5fae', // 서울경제 지면의 파란 띠(날짜 띠 가운데 sedaily.com, 색인 띠)
  photoBg: '#e6e0d3',
} as const;
type PaperColors = { -readonly [K in keyof typeof PAPER_BASE]: string };

// 디자인 시안 비교용 룩(2026-12-16) — 홈 주소에 ?look=ft|economist|retro 를 붙이면 지면 색·질감·제목 서체만 바꿔 같은 기사로 비교한다.
// 기본(base)은 지금 시안 B. 다른 룩은 레퍼런스의 "방향"만 빌린 것이며 각 매체의 로고·서체·이름은 쓰지 않는다.
type LookKey = 'base' | 'ft' | 'economist' | 'retro' | 'real';
const LOOKS: Record<LookKey, { label: string; paper?: Partial<PaperColors>; tune?: PaperTune; css?: (P: PaperColors) => string }> = {
  base: { label: '미색 — 미색 종이 + 은은한 질감(옛 기본)', tune: PAPER_TUNE_CREAM },
  ft: {
    label: '경제지형 — 연분홍 용지색, 질감 없음, 명조 제목',
    paper: { bg: '#fff1e0', edge: '#ecd9c6', ink: '#33302e', inkSoft: '#4d4845', meta: '#807973', rule: '#33302e', hair: '#e9d6c4', accent: '#990f3d', brand: '#0d7680', photoBg: '#f2dfce' },
    tune: { grain: 0, fold: 0, age: 0, ink: 0, gray: 0, sepia: 0, contrast: 1, dot: 0 },
    css: (P) => `.sp-lead-h, .sp-second-h, .sp-side-h { font-family: 'Noto Serif KR', serif; font-weight: 800; letter-spacing: -.035em; }
      .sp-deck-box { background: ${P.accent}; color: #fff; } .lz-tab.is-active::after { background: ${P.accent}; }`,
  },
  economist: {
    label: '주간지형 — 흰 바탕, 빨강 한 가지, 고딕 제목',
    paper: { bg: '#ffffff', edge: '#e3e5e7', ink: '#0d0d0d', inkSoft: '#383e42', meta: '#6b7176', rule: '#0d0d0d', hair: '#d7dadc', accent: '#c8102e', brand: '#c8102e', photoBg: '#eceff1' },
    tune: { grain: 0, fold: 0, age: 0, ink: 0, gray: 0, sepia: 0, contrast: 1, dot: 0 },
    css: (P) => `.lz-np-title { display: inline-block; padding: 8px 16px 6px; background: ${P.accent}; color: #fff; font-family: inherit; font-weight: 900; letter-spacing: .04em; font-size: clamp(24px, 3.2vw, 34px); }
      .sp-side-h, .sp-body { font-family: inherit; } .sp-side-h { font-weight: 800; }
      .lz-mast { border-top-color: ${P.accent}; } .lz-mast::before { display: none; }
      .sp-deck-box { background: ${P.accent}; color: #fff; } .lz-tab.is-active::after { background: ${P.accent}; }`,
  },
  real: {
    label: '실사형 — 실제 종이 지면(e-Paper)처럼: 흰 신문 용지, 굵은 고딕 제목, 작고 촘촘한 본문, 컬러 사진',
    paper: { bg: '#fbfaf6', edge: '#d9d7d0', ink: '#111111', inkSoft: '#262626', meta: '#666666', rule: '#111111', hair: '#b9b9b9', accent: '#111111', brand: '#1a5fb4', photoBg: '#dddddd' },
    tune: { grain: 0.25, fold: 0, age: 0.03, ink: 0.2, gray: 0, sepia: 0, contrast: 1.02, dot: 0 },
    css: (P) => `
      .lz-np-title { font-family: inherit; font-weight: 900; letter-spacing: -.02em; font-size: clamp(40px, 5.6vw, 64px); }
      .lz-np-sub { letter-spacing: .1em; }
      .lz-orn { display: none; }
      .lz-ear { border: 1px solid ${P.meta}; padding: 6px 9px; } .lz-ear-r { border-right: 1px solid ${P.meta}; padding: 6px 9px; }
      .lz-ear-k { color: ${P.ink}; }
      /* 제목 서체는 톱·2~4번·오른쪽 단 모두 같은 명조 한 가지로(2026-12-16 사용자 지적: 좌상단만 달라 보임) */
      .sp-lead-h, .sp-second-h, .sp-side-h { font-family: 'Noto Serif KR', serif; color: ${P.ink}; }
      .sp-lead-h { font-weight: 800; letter-spacing: -.055em; font-size: clamp(30px, 3.6vw, 44px); line-height: 1.2; border-bottom: none; padding-bottom: 8px; }
      /* 종이 한 장 — 뒤에 한 장 더 깔린 듯한 겹침, 가장자리 살짝 어두움, 바닥에 닿는 넓고 옅은 그림자 */
      /* 2026-12-16 그림자가 깊다는 피드백 — 겹침 3px·가장자리 어두움·바닥 그림자 모두 절반 이하로 */
      .lz-paper { box-shadow:
          inset 0 0 60px rgba(110,100,80,.03),
          0 1px 2px rgba(0,0,0,.04),
          3px 3px 0 -1px #f7f6f2, 3px 3px 0 0 #e6e4de,
          0 14px 28px -22px rgba(30,25,15,.16) !important; border-color: ${P.edge} !important; }
      /* 사진 — 인쇄 잉크처럼 채도 약간 낮추고, 종이에 찍힌 경계(안쪽 1px 선) */
      .sp-ht img { filter: saturate(.9) contrast(1.03) !important; }
      .sp-photo-cap, .sp-byline { font-family: inherit; }
      .sp-lead-row { border-bottom: 1px solid ${P.rule}; padding-top: 6px; }
      .sp-deck-box { background: transparent; color: ${P.ink}; border-top: 1px solid ${P.rule}; border-bottom: 1px solid ${P.rule}; padding: 3px 0; align-self: stretch; text-align: center; font-size: 12px; }
      .sp-deck-line { padding-left: 0; font-size: 14px; font-weight: 800; letter-spacing: -.05em; line-height: 1.5; }
      .sp-deck-line::before { content: none; }
      .sp-body { font-size: 12.5px; line-height: 1.62; letter-spacing: -.03em; color: #1a1a1a; }
      .sp-p { text-indent: .5em; }
      .sp-more { display: none; }
      .sp-byline { text-align: right; font-size: 11px; color: #444; }
      .sp-second-h, .sp-side-h { font-weight: 700; letter-spacing: -.05em; text-align: center; }
      .sp-second-h { font-size: clamp(19px, 1.9vw, 23px); }
      .sp-side-h { font-size: clamp(21px, 2vw, 26px); }
      .sp-second-line { color: ${P.ink} !important; font-weight: 700 !important; }
      .sp-side-deck { border-left: none; padding-left: 0; font-size: 13.5px; font-weight: 800; }
    `,
  },
  retro: {
    label: '옛 신문형 — 누런 용지, 망점 사진, 진한 질감',
    paper: { bg: '#efe5cf', edge: '#d6c7a6', ink: '#1e1a14', inkSoft: '#3f382c', meta: '#7d715c', rule: '#1e1a14', hair: '#cdbf9f', accent: '#7a1f12', brand: '#1e1a14', photoBg: '#e0d4b8' },
    tune: { grain: 1, fold: 0.06, age: 0.22, ink: 0.5, gray: 1, sepia: 0.38, contrast: 1.1, dot: 0.32 },
    css: () => `.sp-lead-h, .sp-second-h, .sp-side-h { font-family: 'Noto Serif KR', serif; font-weight: 900; letter-spacing: -.04em; }
      .lz-np-title { font-size: clamp(36px, 5.4vw, 56px); letter-spacing: .18em; }`,
  },
};
// 종이 결 — 아주 옅은 노이즈(SVG feTurbulence). 이미지 파일 없이 데이터 URI로 깐다.
const PAPER_GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .22 0 0 0 .18 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
// 인쇄물 톤 — 사진 채도를 살짝 낮추고 따뜻하게(원본 이미지는 그대로, 표시만).
// 레트로(2026-12-16 B-4) — 종이 접힌 자국(가로 가운데) + 가장자리 누렇게 바램 + 종이 결.
// 세기는 모두 CSS 변수(--pt-*)로 받는다. 기본값은 PAPER_TUNE_DEFAULTS, 로컬에서 ?tune=1 로 열면 조절 패널(PaperTuner)이 값을 바꾼다.
const PAPER_FOLD = 'linear-gradient(to bottom, transparent calc(50% - 1px), rgba(70,55,30,var(--pt-fold)) 50%, rgba(255,252,240,calc(var(--pt-fold) * 5)) calc(50% + 1px), transparent calc(50% + 3px))';
const PAPER_AGE = 'radial-gradient(ellipse 85% 75% at 50% 45%, transparent 55%, rgba(176,142,82,var(--pt-age)) 100%)';
// 부제 줄 — context의 "■" 표시를 줄 나눔으로 쓴다(실제 지면 부제처럼 굵은 줄 여러 개). ■가 없으면 한 덩어리.
function deckLines(context?: string | null): string[] {
  if (!context) return [];
  const parts = context.split('■').map((t) => t.trim()).filter(Boolean);
  return parts.length ? parts : [context.trim()];
}
// 지면용 제목 — 종이 신문처럼 이모지를 뺀다(웹 카드·기사 상세의 제목은 그대로).
function paperHeadline(headline: string): string {
  return displayHeadline(headline).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim();
}
// 지면 본문 — 레터 형식의 핵심 문장(bullets)을 신문 본문 문단으로 쓴다(홈 데이터는 toLensPreviewSummaries가 900자까지만 남김).
// 지면 자체가 서울경제이므로 문장 앞 "서울경제에 따르면"은 떼고 보인다(표시만, 데이터는 그대로).
function bodySentences(l: CmsLens): string[] {
  const letter = (l.lenses ?? []).find((f) => f.format === 'letter' || f.label === '레터');
  return (letter?.bullets ?? []).map((b) => b.replace(/^서울경제(?:신문)?에 따르면\s*/, '').trim()).filter(Boolean);
}
// 지면 날짜 띠 — "2026년 12월 16일 수요일"
function fullPaperDate(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()];
  return `${y}년 ${m}월 ${d}일 ${wd}요일`;
}

// "오늘의 이슈, 4가지 시선" 홈 티저 — 지면 특별 코너(전체·증권·산업·시그널 4탭, 고른 지면의 기사 최대 4건: 히어로 1 + 작은 카드 3).
// 지면 로직은 ../lib/paperSections.ts.
import { SECTIONS, pickSection, paperTitle } from '@/features/news-feed/lib/paperSections';
import { PaperTimeMachine } from './PaperTimeMachine';
import { PaperTuner, PAPER_TUNE_CREAM, PAPER_TUNE_DEFAULTS, paperTuneVars, usePaperTune, type PaperTune } from './PaperTuner';

export function LensPreviewSection({ initialItems, variant = 'home', paperDates, headerAction }: { initialItems?: CmsLens[]; variant?: 'home' | 'archive'; /** archive 변형에서 "전체 보기" 자리에 들어가는 요소(지난 지면의 날짜 선택 달력 등). */ headerAction?: ReactNode; /** 홈 헤더 ◀ ▶로 넘길 수 있는 지면 날짜(최신순, 첫 값 = 지금 보여 주는 날). 없으면 화살표를 그리지 않는다. */ paperDates?: string[] }) {
  // 4개 지면 탭(전체·증권·산업·시그널)이 각각 최신 4건씩만 쓴다 — 최신 100건이면 각 지면 8건 이상 확보. 이 섹션은 bullets를 안 읽어 SSR 요약본으로 충분하다.
  const items = useServerSeededList<CmsLens[], null>(initialItems, null, () => fetchLensPosts(100), (data) => data.length > 0 /* 빈 응답으로 SSR 프리페치 결과를 덮지 않는다 */);
  const [showGuide, setShowGuide] = useState(false);
  // 지면 질감·사진 톤(CSS 변수). 개발 서버에서는 오른쪽 조절 패널로 바꿀 수 있다(PaperTuner.tsx).
  const [tune, setTune] = usePaperTune();
  // 시안 비교 룩 — 주소의 ?look= 값(마운트 후 1회). 기본 외 룩은 정해진 질감값을 쓴다.
  // 기본 시안은 실사형(2026-12-16 확정). 다른 시안은 ?look= 로 비교용.
  const [look, setLook] = useState<LookKey>('real');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('look');
    if (q && q in LOOKS) {
      // 주소 쿼리는 클라이언트에서만 읽을 수 있다(정적 캐시 HTML은 기본 룩) — 마운트 후 1회 반영.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLook(q as LookKey);
      const t = LOOKS[q as LookKey].tune;
      if (t) setTune(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 1회만
  }, []);
  const PAPER: PaperColors = { ...PAPER_BASE, ...LOOKS[look].paper };
  const effTune = tune;
  // 조절 패널에서 시안을 고르면 그 시안의 질감값으로 슬라이더를 맞추고, 주소(?look=)도 바꿔 새로고침·공유해도 유지되게 한다.
  const pickLook = (k: LookKey) => {
    setLook(k);
    setTune(LOOKS[k].tune ?? PAPER_TUNE_DEFAULTS);
    const url = new URL(window.location.href);
    if (k === 'real') url.searchParams.delete('look'); else url.searchParams.set('look', k);
    window.history.replaceState(null, '', url);
  };
  const [guideIndex, setGuideIndex] = useState(0);
  function openGuide(i: number) {
    setGuideIndex(i);
    setShowGuide(true);
  }
  // 가이드를 본 적이 있는지 — 처음 온 사람에게만 안내 버튼이 반짝인다. 서버 HTML과 어긋나지 않게 true(=반짝임 없음)로 시작해 마운트 후 localStorage를 읽는다.
  const [guideSeen, setGuideSeen] = useState(true);
  const router = useRouter();
  useEffect(() => {
    try {
      const seen = !!window.localStorage.getItem(GUIDE_SEEN_KEY);
      void Promise.resolve().then(() => setGuideSeen(seen));
    } catch {
      // 저장소 접근 불가 — 반짝임 없이 둔다.
    }
  }, []);
  // 탭으로 지면을 고르면 고른 지면 안의 기사 4건(히어로 1 + 작은 카드 3)이 신문 1면처럼 동시에 보인다.
  const [activeTab, setActiveTab] = useState(0);
  const [turnDir, setTurnDir] = useState<1 | -1>(1);

  // 홈에서 날짜를 넘긴다. dayIdx 0 = 서버가 보내 준 오늘의 지면이며, 이전 날짜는 클릭 시 한 번 받아 날짜별로 캐시하고 같은 카드에 갈아 끼운다.
  // dayIdx 0 = 서버가 보내 준 오늘의 지면. 그 앞날들은 눌렀을 때 한 번 받아 두고(날짜별 캐시) 같은 카드에 갈아 끼운다.
  const [dayIdx, setDayIdx] = useState(0);
  const [pastItems, setPastItems] = useState<Record<string, CmsLens[]>>({});
  const bookRef = useRef<HTMLDivElement>(null);
  const days = paperDates ?? [];
  // 날짜 전환은 데이터가 준비되면 면 안의 내용을 부드럽게 갈아 끼우는 방식이다.
  function goDay(next: number) {
    if (next === dayIdx) return;
    const d = days[next];
    const ready = next === 0 || pastItems[d] ? Promise.resolve() : loadDay(d);
    ready.then(() => {
      setTurnDir(next < dayIdx ? 1 : -1);
      setDayIdx(next);
    });
  }
  // 그날의 지면 16건을 서버가 줄여 준 API(/api/paper/[date])에서 받아 날짜별로 보관한다.
  function loadDay(d: string): Promise<CmsLens[] | undefined> {
    return fetch(`/api/paper/${d}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ posts?: CmsLens[] }>) : { posts: [] }))
      .then(({ posts }) => {
        if (posts && posts.length > 0) {
          setPastItems((prev) => ({ ...prev, [d]: posts }));
          return posts;
        }
        return undefined;
      })
      .catch(() => undefined);
  }
  // 첫 클릭이 즉시 바뀌도록 바로 앞날을 한가할 때 미리 받아 둔다(약 12KB). 데이터 절약 모드면 건너뛴다.
  useEffect(() => {
    const d = days[1];
    if (!d || variant !== 'home') return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const id = idle(() => void loadDay(d));
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(id as number);
      else window.clearTimeout(id as number);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- days[1]은 서버가 정한 값, loadDay는 매 렌더 새 함수지만 같은 동작
  }, [days[1], variant]);

  // 첫 방문 자동 팝업은 사용하지 않는다. 가이드는 ⓘ 버튼으로 수동으로만 연다.

  // 기본 탭은 항상 "지면 1면"(전체)이다. 관심분야로 마운트 후 탭을 바꾸면 사용자마다 첫 탭이 달라지고 서버 HTML과 어긋나므로 사용하지 않는다.

  // LensFormatGuide가 이 함수를 ESC 리스너 의존성으로 쓰므로 useCallback으로 고정해 리스너 재구독을 막는다.
  const closeGuide = useCallback(() => {
    setShowGuide(false);
    setGuideSeen(true);
    try {
      window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // 저장 실패해도 이번 세션 내 UI 상태는 유지.
    }
  }, []);

  if (!items || items.length === 0) return null;
  // 지난 날을 보는 중이면 그 날 데이터(받는 동안엔 직전 화면을 흐리게 둔다).
  const viewDay = dayIdx > 0 ? days[dayIdx] : undefined;
  const allItems = (viewDay && pastItems[viewDay]) || items;

  // 탭 전환 방향에 따라 지면이 넘어가는 모션 방향을 정한다(오른쪽 탭이면 왼쪽으로).
  function selectTab(i: number) {
    if (i === activeTab) return;
    setTurnDir(i > activeTab ? 1 : -1);
    setActiveTab(i);
  }

  // 탭(지면) 하나 안의 기사 최대 4건 — display_order가 있으면 같은 날짜 안에서 오름차순, 날짜는 최신 우선.
  // 이 4건을 "히어로 1 + 작은 카드 3"으로 동시에 보여 준다.
  const activeSection = SECTIONS[activeTab];
  const sectionArticles = pickSection(allItems, activeTab);

  const hero = sectionArticles[0] ?? null;
  const heroHref = hero ? lensPath(hero) : null;
  // 가이드 하단 버튼("지금 읽으러 갈래요" 등) — 고른 형식으로 지금 보고 있는 지면의 1면 기사를 바로 연다(?v=1~4가 형식 탭이다).
  function goToFormat(formatIndex: number) {
    closeGuide();
    if (heroHref) router.push(`${heroHref}?v=${formatIndex + 1}`);
  }

  // 한 면의 내용을 그리는 함수. 날짜 전환 중 두 날짜의 면을 동시에 그려야 해서 분리했다.
  // 2026-12-16 시안 B-2 — 서울경제 종이 지면 1면(e-Paper)과 같은 구성으로 조판한다.
  //  왼쪽 넓은 단(main): ①톱기사 큰 제목 → [부제 단 | 톱기사 사진] → ②③ 둘째·셋째 기사(가운데 제목 + [부제 | 사진])
  //  오른쪽 좁은 단(side): ④오른쪽 톱(명조 제목·사진·부제). 한 면 = 기사 4건(①~④)만 담는다.
  //  오른쪽 단 아래: 타임머신(같은 날짜의 10·20·30년 전 서울경제 1면). 다른 면 톱기사 색인은 2026-12-16 사용자 요청으로 뺐다.
  //  기사 배치: sa[0]=톱기사, sa[1]·sa[2]=왼쪽 단 아래 기사, sa[3]=오른쪽 톱. 기사마다 자기 사진만 붙인다.
  const pageBody = (sa: CmsLens[]) => {
    const h = sa[0];
    if (!h) return null;
    const hHref = lensPath(h);
    // 사진은 반드시 그 기사 자신의 사진만 쓴다. 다른 기사 사진을 톱기사 옆에 두면 그 기사 사진으로 오해된다(2026-12-16, 산업면에서 확인).
    const photo = pickLensPhoto(h);
    const seconds = sa.slice(1, 3);
    const sideTop = sa[3] ?? null;
    const sidePhoto = sideTop ? pickLensPhoto(sideTop) : null;
    return (
      <div className="sp-page">
        <div className="sp-main">
          {/* ① 톱기사 제목 — 굵은 고딕, 왼쪽 단 폭 전체 */}
          <Link href={hHref!} prefetch className="sp-lead-h lz-h">{paperHeadline(h.headline)}</Link>
          {/* ② 부제 단 + 사진 뉴스 */}
          <div className={`sp-lead-row${photo ? '' : ' no-photo'}`}>
            <Link href={hHref!} prefetch className="sp-deck-col">
              <span className="sp-deck-box">{activeSection.label}</span>
              <span className="sp-deck-lines">
                {deckLines(h.context).map((line, k) => (
                  <span key={k} className="sp-deck-line">{line}</span>
                ))}
              </span>
              <span className="sp-body">
                {bodySentences(h).slice(0, photo ? 2 : 4).map((t, k) => <span key={k} className="sp-p">{t}</span>)}
              </span>
              <span className="sp-byline">{kstDateTimeLabel(h.published_at) ?? h.date.replaceAll('-', '.')}</span>
              <span className="sp-more">기사 전문 <span aria-hidden>→</span></span>
            </Link>
            {photo && (
              <Link href={hHref!} prefetch className="sp-photo">
                <span data-hero-img className="sp-photo-img sp-ht">
                  <Image src={photo} alt={paperHeadline(h.headline)} fill sizes="(max-width: 900px) 100vw, 560px"
                    style={{ objectFit: 'cover', objectPosition: 'center' }} />
                </span>
                {bodySentences(h).length > 2 && (
                  <span className="sp-body sp-body-2col">
                    {bodySentences(h).slice(2).map((t, k) => <span key={k} className="sp-p">{t}</span>)}
                  </span>
                )}
              </Link>
            )}
          </div>
          {/* ②③ 둘째·셋째 기사 — 왼쪽 단 안에서 2단으로 나란히(제목 → 사진 → 부제). 오른쪽 단과 높이를 맞춘다. */}
          {seconds.length > 0 && (
            <div className="sp-seconds">
              {seconds.map((second) => {
                const sp = pickLensPhoto(second);
                return (
                  <Link key={second.id} href={lensPath(second)} prefetch className="sp-second">
                    <span className="sp-second-h">{paperHeadline(second.headline)}</span>
                    {sp && (
                      <span className="sp-second-img sp-ht">
                        <Image src={sp} alt={paperHeadline(second.headline)} fill sizes="(max-width: 900px) 100vw, 380px"
                          style={{ objectFit: 'cover' }} />
                      </span>
                    )}
                    {deckLines(second.context).slice(0, 1).map((line, k) => (
                      <span key={k} className="sp-deck-line sp-second-line">{line}</span>
                    ))}
                    <span className="sp-body">
                      {bodySentences(second).slice(0, 3).map((t, k) => <span key={k} className="sp-p">{t}</span>)}
                    </span>
                    <span className="sp-byline">{kstDateTimeLabel(second.published_at) ?? second.date.replaceAll('-', '.')}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="sp-side">
          {/* ④ 오른쪽 톱 — 명조 제목 */}
          {sideTop && (
            <Link href={lensPath(sideTop)} prefetch className="sp-side-top">
              <span className="sp-side-h">{paperHeadline(sideTop.headline)}</span>
              {sidePhoto && (
                <span className="sp-side-img sp-ht">
                  <Image src={sidePhoto} alt={paperHeadline(sideTop.headline)} fill sizes="(max-width: 900px) 100vw, 360px"
                    style={{ objectFit: 'cover' }} />
                </span>
              )}
              {sideTop.context && <span className="sp-side-deck">{sideTop.context.replace(/■/g, ' ').trim()}</span>}
              <span className="sp-body">
                {bodySentences(sideTop).map((t, k) => <span key={k} className="sp-p">{t}</span>)}
              </span>
              <span className="sp-byline">{kstDateTimeLabel(sideTop.published_at) ?? sideTop.date.replaceAll('-', '.')}</span>
            </Link>
          )}
          {/* ⑤ 타임머신 — 오른쪽 단 아래 빈 곳에 같은 날짜의 10·20·30년 전 서울경제 1면. */}
          <PaperTimeMachine date={h.date} colors={PAPER} />
        </div>
      </div>
    );
  };

  return (
    <section style={{ padding: 'clamp(28px, 4vw, 40px) 0 0' }}>
      <style>{`
        /* 지면 탭 — 세리프 라벨 + 잉크색 밑줄, 미끄러지는 인디케이터
           (2026-09-30 최종 정리). */
        /* 선(스트로크) 체계 — 2026-12-16 정리. 지면 안의 모든 선은 아래 네 가지 중 하나다.
           ① 굵은 선 2px 먹색: 날짜 띠 윗선(1px과 겹쳐 이중선), 선택된 탭 밑줄, 오른쪽 단 부제 막대, 입력칸 포커스
           ② 기본 선 1px 먹색: 가로 구획(날짜 띠 아래, 톱 제목 아래, 2~4번 기사 위, 타임머신 위)
           ⑤ 상자·버튼 테두리 1px 회색(meta) + 안의 글자·화살표는 먹색: 날짜 이동 ◀▶, 1면 보기, 제호 양옆 상자(실사형).
              먹색 테두리는 무거워 보여서(2026-12-16 피드백) 회색으로 낮추고, 마우스를 올리면 먹색으로 채운다.
           ③ 가는 선 1px 연회색(hair): 세로 단 구분 전부, 기사 안의 가로 구분, 탭 사이 짧은 칸막이
           ④ 사진 테두리 1px 반투명 먹색(안쪽): 사진·지면 이미지 모두
           모서리는 지면 안에서 모두 직각(0). 1.5px·3px·4px처럼 이 넷 밖의 굵기는 쓰지 않는다. */
        .sp-ht::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.09); }
        .lz-step { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 0; background: transparent; color: ${PAPER.ink}; border: 1px solid ${PAPER.meta}; cursor: pointer; padding: 0; transition: background .15s ease, border-color .15s ease; }
        .lz-step:hover:not(:disabled) { background: ${PAPER.ink}; border-color: ${PAPER.ink}; color: ${PAPER.bg}; }
        .lz-step:disabled { opacity: .3; cursor: default; }
        /* 탭·날짜 전환: 가벼운 슬라이드 + 페이드 */
        .lz-turn { animation: lz-fade .16s ease-out both; }
        @keyframes lz-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .lz-turn { animation: none !important; } }
        /* 제호(nameplate) — 가운데 큰 명조 제호 + 한 줄 부제. 그 아래 날짜 띠는 굵은선(3px)+가는선(1px) 이중 괘선으로 위를 막고 가는선으로 아래를 닫는다. */
        .lz-np { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 16px; text-align: center; padding: 2px 0 12px; }
        .lz-np-center { grid-column: 2; }
        .lz-ear { display: flex; flex-direction: column; gap: 3px; max-width: 190px; padding: 2px 0 2px 10px; border-left: 1px solid ${PAPER.hair}; text-align: left; }
        .lz-ear-r { padding: 2px 10px 2px 0; border-left: none; border-right: 1px solid ${PAPER.hair}; }
        .lz-ear-r { justify-self: end; text-align: right; }
        .lz-ear-l { justify-self: start; }
        .lz-ear-k { font-size: 10px; font-weight: 700; letter-spacing: .16em; color: ${PAPER.meta}; }
        .lz-ear-v { font-family: 'Noto Serif KR', serif; font-size: 12.5px; font-weight: 600; line-height: 1.4; color: ${PAPER.inkSoft}; word-break: keep-all; }
        @media (max-width: 760px) { .lz-ear { display: none; } .lz-np { grid-template-columns: 1fr; } .lz-np-center { grid-column: 1; } }
        .lz-np-title { display: block; font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: clamp(30px, 4.6vw, 46px); line-height: 1; letter-spacing: .12em; color: ${PAPER.ink}; }
        .lz-orn { display: inline-block; margin: 0 .8em; font-size: 8px; vertical-align: 2px; letter-spacing: 0; color: ${PAPER.meta}; }
        .lz-np-sub { display: block; margin-top: 8px; font-size: 12px; font-weight: 600; letter-spacing: .22em; color: ${PAPER.meta}; }
        .lz-mast { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; padding: 6px 0; margin-bottom: 0; position: relative;
          border-top: 2px solid ${PAPER.rule}; border-bottom: 1px solid ${PAPER.rule}; }
        .lz-mast::before { content: ''; position: absolute; left: 0; right: 0; top: -5px; border-top: 1px solid ${PAPER.rule}; }
        .lz-mast-l { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
        .lz-mast > :last-child { justify-self: end; }
        .lz-mast-bar { justify-self: center; min-width: min(320px, 28vw); padding: 2px 18px; background: ${PAPER.brand}; color: #fff; font-size: 11.5px; font-weight: 600; letter-spacing: .08em; text-align: center; }
        @media (max-width: 760px) { .lz-mast { grid-template-columns: 1fr auto; } .lz-mast-bar { display: none; } }
        .lz-founded { margin-right: 10px; padding-right: 12px; border-right: 1px solid ${PAPER.hair}; font-size: 11.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; white-space: nowrap; }
        @media (max-width: 1100px) { .lz-founded { display: none; } }
        .lz-mast-link { color: ${PAPER.ink}; font-size: 13.5px; font-weight: 700; text-decoration: none; margin-left: 6px; border-bottom: 1px solid transparent; }
        .lz-mast-link:hover { border-bottom-color: ${PAPER.ink}; }
        /* 지면 탭(2026-12-16 시안 B) — 신문 섹션 색인처럼 4칸 고정 그리드. 칸마다 면 기호(A1…D1) + 섹션명(명조) + 기사 수.
           선택된 칸은 위쪽 남색 굵은 띠 + 살짝 짙은 종이색, 칸 사이는 세로 가는 괘선. */
        /* 면 색인(2026-12-16 B-3) — 큰 4칸 탭 대신 실제 지면의 면 표시처럼 한 줄 글자. 선 두께 체계: 굵은선 2px(제호 아래)만, 나머지는 1px.
           선택된 면 = 먹색 굵은 글자 + 글자 폭만큼 1.5px 밑줄(배경색·굵은 띠 없음). */
        .lz-tabs { display: flex; align-items: stretch; gap: 0; margin: 0 0 20px; border-bottom: 1px solid ${PAPER.hair}; overflow-x: auto; scrollbar-width: none; }
        .lz-tabs::-webkit-scrollbar { display: none; }
        .lz-tab { position: relative; display: inline-flex; align-items: baseline; gap: 7px; flex: none; padding: 11px 18px 10px; border: none; border-radius: 0; background: transparent;
          font-family: inherit; cursor: pointer; color: ${PAPER.meta}; transition: color .18s ease; }
        .lz-tab:first-child { padding-left: 0; }
        .lz-tab + .lz-tab::before { content: ''; position: absolute; left: 0; top: 50%; height: 11px; margin-top: -5px; border-left: 1px solid ${PAPER.hair}; }
        .lz-tab::after { content: ''; position: absolute; left: 18px; right: 18px; bottom: -1px; height: 2px; background: ${PAPER.ink}; transform: scaleX(0); transform-origin: left; transition: transform .22s cubic-bezier(.4,0,.2,1); }
        .lz-tab:first-child::after { left: 0; }
        .lz-tab:hover { color: ${PAPER.ink}; }
        .lz-tab.is-active { color: ${PAPER.ink}; }
        .lz-tab.is-active::after { transform: scaleX(1); }
        .lz-tab:focus-visible { outline: 1px solid ${PAPER.ink}; outline-offset: -1px; }
        .lz-tab-code { font-size: 10.5px; font-weight: 600; letter-spacing: .1em; font-variant-numeric: tabular-nums; }
        .lz-tab-name { font-size: 14.5px; font-weight: 600; letter-spacing: -.015em; white-space: nowrap; }
        .lz-tab.is-active .lz-tab-name { font-weight: 800; }
        @media (max-width: 560px) { .lz-tab { padding: 10px 12px 9px; } .lz-tab::after { left: 12px; right: 12px; } .lz-tab-name { font-size: 14px; } }
        @media (prefers-reduced-motion: reduce) { .lz-tab::after { transition: none; } }

        /* 4차 리디자인(2026-09-30, 사용자 지적 — "카드 세로 길이가.. 지면
           신문이 어떻게 배치돼있나요?"). 실제 신문 지면은 좌우 2단 분할이
           아니라 컬럼 그리드다 — 리드 기사가 여러 컬럼 폭 + 큰 사진으로
           위쪽 전체를 차지하고, 작은 기사들은 그 아래 좁은 컬럼으로
           나열된다(대칭 그리드가 아니라 "위 크게, 아래 여러 개"). 왼쪽
           작은 사진+오른쪽 텍스트로 나란히 두던 히어로를 사진이 위, 헤드라인이
           아래로 오는 세로 배치로 바꾸고(사진을 훨씬 크게 쓸 수 있다),
          좁은 세로 사이드바였던 부기사 3건을 히어로 아래 가로 3열로
           내렸다 — 컬럼 폭이 다른 두 블록이 나란히 있어 높이가 안 맞던
           문제도 이걸로 자연히 해소된다(전부 한 칼럼 폭 기준으로 쌓이므로).
           부기사에도 작은 썸네일을 붙여 3열이 허전해 보이지 않게 했다. */
        /* ── 서울경제 1면 구성(시안 B-2) ── */
        .sp-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
        
        @media (min-width: 900px) {
          .sp-page { grid-template-columns: minmax(0, 2.15fr) minmax(0, 1fr); gap: 0; }
          .sp-side { margin-left: clamp(20px, 2.4vw, 28px); padding-left: clamp(20px, 2.4vw, 28px); border-left: 1px solid ${PAPER.hair}; }
        }
        .sp-page a { text-decoration: none; color: inherit; }
        .sp-lead-h { display: block; font-weight: 900; font-size: clamp(28px, 3.7vw, 44px); line-height: 1.22; letter-spacing: -.04em; color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance;
          padding-bottom: clamp(12px, 1.4vw, 16px); border-bottom: 1px solid ${PAPER.rule}; transition: color .18s ease; }
        .sp-lead-h:hover { color: ${PAPER.accent}; }
        .sp-lead-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 16px 0 18px; border-bottom: 1px solid ${PAPER.hair}; }
        @media (min-width: 640px) { .sp-lead-row { grid-template-columns: minmax(0, 1fr) minmax(0, 2.1fr); gap: 20px; } .sp-lead-row.no-photo { grid-template-columns: minmax(0, 1fr); } }
        .sp-deck-col { display: flex; flex-direction: column; gap: 12px; }
        .sp-deck-box { align-self: flex-start; padding: 3px 10px 2px; background: ${PAPER.ink}; font-size: 12.5px; font-weight: 800; letter-spacing: .04em; color: ${PAPER.bg}; }
        .sp-deck-lines { display: flex; flex-direction: column; gap: 6px; }
        .sp-deck-line { display: block; position: relative; padding-left: 1.05em; font-size: 15.5px; font-weight: 700; line-height: 1.55; letter-spacing: -.035em; color: ${PAPER.ink}; word-break: keep-all; }
        .sp-deck-line::before { content: '■'; position: absolute; left: 0; top: .12em; font-size: .62em; }
        .sp-second-line { padding-left: 0 !important; }
        .sp-second-line::before { content: none; }
        /* 망점 인쇄 사진(약하게) — 갈색 단색 + 3px 점무늬. 기사에 마우스를 올리면 원래 색으로 돌아온다. */
        .sp-ht img { filter: grayscale(var(--pt-gray)) sepia(var(--pt-sepia)) contrast(var(--pt-contrast)); transition: filter .35s ease, transform .5s cubic-bezier(.22,.8,.22,1); }
        .sp-ht::after { content: ''; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply; opacity: var(--pt-dot); transition: opacity .35s ease;
          background-image: radial-gradient(circle at center, rgba(40,30,18,.9) .55px, transparent 1.15px); background-size: 3px 3px; }
        a:hover .sp-ht img, a:focus-visible .sp-ht img { filter: none; }
        a:hover .sp-ht::after, a:focus-visible .sp-ht::after { opacity: 0; }
        @media (prefers-reduced-motion: reduce) { .sp-ht img, .sp-ht::after { transition: none; } }
        /* 잉크 번짐 — 본문 글자 가장자리를 아주 살짝 */
        .sp-body { text-shadow: 0 0 .35px rgba(28,26,23,var(--pt-ink)); }
        /* 종이 결 — 지면 전체 위에 곱하기로 얹는 오버레이(글자 위에도 살짝 묻어 인쇄물처럼). */
        .lz-paper { position: relative; }
        .lz-paper::after { content: ''; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply; opacity: var(--pt-grain); background-image: ${PAPER_GRAIN}; }
        /* 신문 본문 — 명조, 양끝 맞춤, 문단 첫 줄 들여쓰기. 2단 본문은 단 사이 가는 괘선. */
        .sp-body { display: block; font-family: 'Noto Serif KR', serif; font-size: 13.5px; line-height: 1.72; letter-spacing: -.02em; color: #2e2a24; text-align: justify; word-break: break-all; line-break: strict; }
        .sp-p { display: block; text-indent: .7em; }
        .sp-p + .sp-p { margin-top: 2px; }
        .sp-body-2col { margin-top: 12px; }
        @media (min-width: 640px) { .sp-body-2col { column-count: 2; column-gap: 22px; column-rule: 1px solid ${PAPER.hair}; } .sp-body-2col .sp-p { break-inside: avoid-column; } }
        .sp-byline { display: block; font-size: 11.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; }
        .sp-more { align-self: flex-start; font-size: 12.5px; font-weight: 700; color: ${PAPER.ink}; border-bottom: 1px solid ${PAPER.ink}; }
        .sp-deck-col:hover .sp-more { color: ${PAPER.accent}; border-color: ${PAPER.accent}; }
        .sp-photo { display: block; }
        .sp-photo-img { display: block; position: relative; width: 100%; aspect-ratio: 3 / 2; overflow: hidden; background: ${PAPER.photoBg}; }
        .sp-seconds { display: grid; grid-template-columns: minmax(0, 1fr); padding-top: 4px; }
        @media (min-width: 640px) {
          .sp-seconds { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(28px, 3vw, 40px); }
          .sp-second + .sp-second { position: relative; }
          .sp-second + .sp-second::before { content: ''; position: absolute; top: 16px; bottom: 0; left: calc(clamp(28px, 3vw, 40px) / -2); border-left: 1px solid ${PAPER.hair}; }
        }
        @media (max-width: 639px) { .sp-second + .sp-second { border-top: 1px solid ${PAPER.rule}; } }
        .sp-second { display: flex; flex-direction: column; gap: 10px; padding: 16px 0 6px; }
        .sp-second-h { display: block; font-weight: 900; font-size: clamp(19px, 1.8vw, 22px); line-height: 1.34; letter-spacing: -.045em; color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance; transition: color .18s ease; }
        .sp-second:hover .sp-second-h { color: ${PAPER.accent}; }
        .sp-second-img { display: block; position: relative; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; background: ${PAPER.photoBg}; }
        .sp-second-line { font-size: 13.5px !important; font-weight: 600 !important; color: ${PAPER.inkSoft} !important; display: -webkit-box !important; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        /* 오른쪽 단은 세로 flex — 아래 타임머신 상자가 남는 높이를 채워 왼쪽 단과 바닥선을 맞춘다. */
        .sp-side { display: flex; flex-direction: column; }
        .sp-side-top { display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px; }
        .sp-side-h { display: block; text-align: center; font-weight: 900; font-size: clamp(20px, 1.9vw, 25px); line-height: 1.36; letter-spacing: -.04em; color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance; transition: color .18s ease; }
        .sp-side-top:hover .sp-side-h { color: ${PAPER.accent}; }
        .sp-side-img { display: block; position: relative; width: 100%; aspect-ratio: 3 / 2; overflow: hidden; background: ${PAPER.photoBg}; }
        .sp-side-deck { font-size: 14px; font-weight: 700; line-height: 1.6; letter-spacing: -.03em; color: ${PAPER.ink}; word-break: keep-all; padding-left: 10px; border-left: 2px solid ${PAPER.rule}; }
        /* 1면 톱기사 조판 */
        .lz-top-meta { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
        .lz-top-sec { font-size: 12px; font-weight: 800; letter-spacing: .06em; color: ${PAPER.accent}; padding-right: 8px; border-right: 1px solid ${PAPER.hair}; }
        .lz-top-date { font-size: 12.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; }
        .lz-top-h { display: block; font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: clamp(27px, 4vw, 44px); line-height: 1.2; letter-spacing: -.04em;
          color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance; margin-bottom: clamp(14px, 1.8vw, 20px); }
        .lz-top-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
        @media (min-width: 760px) {
          .lz-top-grid { grid-template-columns: minmax(0, 1.85fr) minmax(0, 1fr); gap: 0; }
          .lz-top-side { padding-left: clamp(18px, 2.4vw, 28px); margin-left: clamp(18px, 2.4vw, 28px); border-left: 1px solid ${PAPER.hair}; }
          .lz-top-grid.no-photo { grid-template-columns: minmax(0, 1fr); }
          .lz-top-grid.no-photo .lz-top-side { border-left: none; margin-left: 0; padding-left: 0; }
        }
        .lz-top-photo { display: block; position: relative; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; background: ${PAPER.photoBg}; }
        .lz-top-side { display: flex; flex-direction: column; justify-content: space-between; gap: 16px; padding-bottom: 6px; }
        /* 부제 — 한국 신문 1면의 왼쪽 굵은 세로줄 부제 */
        .lz-top-deck { display: block; padding-left: 12px; border-left: 4px solid ${PAPER.rule}; font-family: 'Noto Serif KR', serif; font-size: clamp(15px, 1.5vw, 17px); font-weight: 700;
          line-height: 1.6; letter-spacing: -.02em; color: ${PAPER.inkSoft}; word-break: keep-all; }
        .lz-top-more { align-self: flex-start; font-size: 13px; font-weight: 700; color: ${PAPER.ink}; border-bottom: 1px solid ${PAPER.ink}; padding-bottom: 1px; }
        .lz-issue:hover .lz-top-more { color: ${PAPER.accent}; border-color: ${PAPER.accent}; }
        .lz-minor-col { display: grid; grid-template-columns: minmax(0, 1fr); }
        @media (min-width: 640px) {
          .lz-minor-col { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        .lz-minor { display: block; padding: 0 clamp(14px, 2vw, 20px) 8px; text-decoration: none;
          border-bottom: 1px solid ${PAPER.hair}; transition: background .15s ease; }
        .lz-minor:last-child { border-bottom: none; }
        @media (max-width: 639px) { .lz-minor { padding-left: 0 !important; padding-right: 0 !important; } }
        @media (min-width: 640px) {
          .lz-minor { border-bottom: none; border-right: none; }
          /* 신문 단 구분 — 세 단의 폭을 같게 두고(column-gap), 단 사이 가운데에 세로 가는 괘선을 긋는다. */
          .lz-minor-col { column-gap: clamp(28px, 3.6vw, 44px); }
          .lz-minor { position: relative; padding-left: 0 !important; padding-right: 0 !important; }
          .lz-minor + .lz-minor::before { content: ''; position: absolute; top: 0; bottom: 8px; left: calc(clamp(28px, 3.6vw, 44px) / -2); border-left: 1px solid ${PAPER.hair}; }
        }
        .lz-minor:hover { background: transparent; }
        .lz-minor:hover .lz-minor-thumb-img { transform: scale(1.05); }
        .lz-minor:hover .lz-minor-h { color: ${PAPER.accent}; }
        .lz-minor-h { transition: color .18s ease; }
        .lz-minor:hover .lz-minor-thumb-img { transform: scale(1.045); }
        .lz-minor:focus-visible { outline: 2px solid ${PAPER.accent}; outline-offset: -2px; }

        /* 헤더 타이포(2026-10-04) — 머리글은 작게, 한 줄 카피는 세리프로 크고 차분하게. */
        .lz-kick { margin: 0; font-size: 14px; font-weight: 700; letter-spacing: .01em; color: ${PAPER.ink}; }
        .lz-date { font-size: 12.5px; font-weight: 600; color: #b7b2a6; }
        .lz-lead { margin: 0; font-family: 'Noto Serif KR', serif; font-size: clamp(21px, 4.6vw, 26px); font-weight: 700; line-height: 1.4; letter-spacing: -0.025em;
          color: #1f2937; word-break: keep-all; text-wrap: balance; animation: lz-lead-in .6s cubic-bezier(.22,.8,.22,1) both; }
        .lz-mark { position: relative; display: inline-block; white-space: nowrap; }
        .lz-mark-line { position: absolute; left: -2px; bottom: -5px; width: calc(100% + 4px); height: 9px; overflow: visible; }
        .lz-mark-line path { stroke-dasharray: 1; stroke-dashoffset: 1; animation: lz-mark-draw .8s cubic-bezier(.22,.8,.22,1) .45s forwards; }
        .lz-intro { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
        .lz-intro .lz-ways { margin-top: 0; }
        .lz-head { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
        .lz-intro-text { min-width: 0; }
        .lz-sub { margin: 0; font-size: clamp(14px, 3.4vw, 15.5px); font-weight: 600; line-height: 1.6; color: #4b5563; word-break: keep-all; text-wrap: balance; animation: lz-lead-in .6s cubic-bezier(.22,.8,.22,1) .08s both; }
        @keyframes lz-lead-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes lz-mark-draw { to { stroke-dashoffset: 0; } }
        .lz-find { display: inline-block; margin-top: 8px; font-size: 13.5px; font-weight: 500; color: #3d70de; text-decoration: none; border-bottom: 1px solid rgba(61,112,222,.3); padding-bottom: 1px; word-break: keep-all; transition: color .15s ease, border-color .15s ease; }
        .lz-find:hover { color: #3260c8; border-color: #3260c8; }
        @media (prefers-reduced-motion: reduce) { .lz-lead, .lz-sub { animation: none; } .lz-mark-line path { animation: none; stroke-dashoffset: 0; } }

        /* 네 칩(2026-10-04) — 질문 → 답 → "이렇게 볼 수 있어요"로 이어지는 시선 흐름의 끝. 칩 하나가 곧 안내 버튼이다.
           색은 사이트의 CI 파랑 계열(글자 #2f5fc4 on #f3f7ff, 테두리 #dbe6fb). 처음 온 사람에게만 첫 칩에 링이 3번 퍼진다(그 뒤엔 멈춤). */
        .lz-ways { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; margin-top: 14px; }
        .lz-flow { display: flex; align-items: center; flex-wrap: nowrap; gap: 6px; min-width: 0; max-width: 100%; }
        .lz-way-arrow { flex: none; width: 20px; height: 12px; }
        .lz-way-arrow-p { stroke-dasharray: 1; stroke-dashoffset: 1; animation: lz-arrow-draw .5s cubic-bezier(.22,.8,.22,1) forwards; }
        @keyframes lz-arrow-draw { to { stroke-dashoffset: 0; } }
        /* 아주 좁은 화면(≈340px 이하)에서는 아이콘을 빼고 글자만 — 한 줄 유지가 우선이다. */
        @media (max-width: 350px) { .lz-way svg { display: none; } }
        /* 흐름 애니메이션(6초 주기, 반복) — 불빛이 읽기 → 웹툰 → 듣기 → 영상 순서로 칩에 차례로 켜지고, 칩 사이 화살표를 따라 이어진다.
           칩마다 1.2초씩 어긋난 지연(--i)으로 한 번에 하나만 켜진다. 마우스를 올리면 멈춰 누르기 편하다. */
        .lz-way { animation: lz-run 6s ease-in-out infinite; animation-delay: calc(var(--i, 0) * 1.2s + 1.4s); }
        /* 켜진 칩 = 그림자가 깊어지며 살짝 떠오르고, 옅은 파랑 막(::after)이 덮인다(그라데이션 면은 중간값이 안 만들어져서 막의 투명도로 켠다). */
        .lz-way::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: rgba(61,112,222,.08); opacity: 0; pointer-events: none;
          animation: lz-run-tint 6s ease-in-out infinite; animation-delay: calc(var(--i, 0) * 1.2s + 1.4s); }
        @keyframes lz-run {
          0%, 24%, 100% { transform: none; box-shadow: 0 1px 2px rgba(17,24,39,.05), 0 4px 10px -6px rgba(61,112,222,.22); border-color: rgba(61,112,222,.08); }
          6%, 16% { transform: translateY(-1px); box-shadow: 0 1px 2px rgba(17,24,39,.06), 0 6px 14px -7px rgba(61,112,222,.34); border-color: rgba(61,112,222,.16); }
        }
        @keyframes lz-run-tint { 0%, 24%, 100% { opacity: 0; } 6%, 16% { opacity: 1; } }
        .lz-way-arrow-flow { stroke-dasharray: .32 1.4; stroke-dashoffset: 1; opacity: 0; animation: lz-arrow-run 6s linear infinite; animation-delay: calc(var(--d, 0s)); }
        @keyframes lz-arrow-run {
          0% { stroke-dashoffset: 1; opacity: 1; }
          14% { stroke-dashoffset: -.4; opacity: 1; }
          15%, 100% { stroke-dashoffset: -.4; opacity: 0; }
        }
        .lz-ways:hover .lz-way, .lz-ways:hover .lz-way::after, .lz-ways:hover .lz-way-arrow-flow, .lz-way:focus-visible { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) { .lz-way-arrow-p { animation: none; stroke-dashoffset: 0; } .lz-way, .lz-way::after, .lz-way-arrow-flow { animation: none; } .lz-way-arrow-flow { display: none; } }
        /* 2026-10-04 — 테두리는 거의 안 보이게(파랑 8% 한 줄), 면은 그라데이션 없는 단색, 그림자는 두 겹뿐. 과하면 "AI가 만든 티"가 나서
           효과는 한 단계 덜어낸 선에서 멈춘다. */
        .lz-way { position: relative; display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 15px 0 12px; border: 1px solid #dbe6fb; border-radius: 999px;
          background: #fff; color: #2f5fc4; font-size: 14px; font-weight: 700; font-family: inherit; letter-spacing: -0.01em; cursor: pointer; white-space: nowrap;
          transition: background .2s ease, box-shadow .2s ease, transform .2s ease; }
        @media (max-width: 420px) {
          .lz-ways { width: 100%; min-width: 0; }
          .lz-flow { gap: 2px; width: 100%; }
          .lz-way { flex: 1 1 0; min-width: 0; justify-content: center; height: 34px; padding: 0 6px; gap: 4px; font-size: 13.5px; }
          .lz-way-arrow { width: 12px; }
        }
        .lz-way:hover { background: #ebf1fe; transform: translateY(-1px); }
        .lz-way:active { transform: translateY(0) scale(.97); box-shadow: 0 1px 2px rgba(17,24,39,.06); }
        .lz-way:focus-visible { outline: 2px solid #3d70de; outline-offset: 2px; }
        .lz-way[data-new='true']::before { content: ''; position: absolute; inset: -1px; border-radius: inherit; border: 2px solid #5b8def; opacity: 0;
          animation: lz-ping 1.8s ease-out 1.2s 3; pointer-events: none; }
        @keyframes lz-ping { 0% { opacity: .55; transform: scale(1); } 100% { opacity: 0; transform: scale(1.3); } }
        .lz-ways-hint { margin-left: 4px; font-size: 12.5px; font-weight: 600; color: #9ca3af; }
        @media (max-width: 420px) { .lz-ways-hint { flex-basis: 100%; margin: 2px 0 0 2px; } }
        @media (prefers-reduced-motion: reduce) { .lz-way[data-new='true']::before { animation: none; } .lz-way { transition: none; } }

        /* 지면 위 소개 영역 톤 정리(2026-12-16) — 파랑 알약 버튼·노란 물결 밑줄·흐르는 불빛을 걷어내고 지면과 같은 먹색·회색 선·직각으로.
           (위의 2026-10-04 칩 규칙을 덮어쓴다. 마크업·링크·안내 열기 동작은 그대로) */
        .lz-lead { color: #111; }
        .lz-mark-line { display: none; }
        .lz-sub { color: #444; font-weight: 500; }
        .lz-find { color: #111; font-weight: 600; border-bottom-color: #999; }
        .lz-find:hover { color: #111; border-bottom-color: #111; }
        .lz-way, .lz-way::after, .lz-way-arrow-flow { animation: none !important; }
        .lz-way::after, .lz-way-arrow-flow { display: none; }
        .lz-way { height: 34px; border: 1px solid #666; border-radius: 0; background: transparent; color: #111; box-shadow: none; transition: background .15s ease, color .15s ease, border-color .15s ease; }
        .lz-way:hover { background: #111; border-color: #111; color: #fbfaf6; transform: none; }
        .lz-way:active { transform: none; box-shadow: none; }
        .lz-way:focus-visible { outline: 1px solid #111; outline-offset: 2px; }
        .lz-way[data-new='true']::before { border-radius: 0; border: 1px solid #111; }
        .lz-way-arrow-p { stroke: #999; stroke-width: 1.2; }
        .lz-ways-hint { color: #888; font-weight: 500; }
        .lz-issue .lz-h { transition: color .18s ease; }
        .lz-issue:hover .lz-h { color: ${PAPER.accent}; }
        .lz-issue [data-hero-img] img { transition: transform .5s cubic-bezier(.22,.8,.22,1); }
        .lz-issue:hover [data-hero-img] img { transform: scale(1.03); }
        ${LOOKS[look].css?.(PAPER) ?? ''}
      `}</style>

      {variant === 'home' && (
        <div style={{ marginBottom: 'clamp(28px, 4vw, 40px)' }}>
        {/* 소개 문구 영역 */}
        {/* 카피 구성: 페인포인트와 해결을 말하는 한 줄(큰 글씨) → 해결 방법(읽고·듣고·보는 네 가지). 제작 방식 고지는 기사 하단 AiDisclaimer·푸터에 있다. */}
        {/* 질문(큰 세리프)과 답(작은 고딕)을 한 줄에 — 넓은 화면에선 기준선을 맞춰 나란히, 좁은 화면에선 자연스럽게 아래로 줄바꿈. */}
        {/* 소개 영역 — 왼쪽 문구 두 줄, 오른쪽 형식 칩. */}
        <div className="lz-intro">
        <div className="lz-intro-text">
        <div className="lz-head">
        <p className="lz-lead">
          뉴스 챙겨보기{' '}
          <span className="lz-mark">
            어려우시죠?
            <svg className="lz-mark-line" viewBox="0 0 120 10" preserveAspectRatio="none" aria-hidden>
              <path d="M2 6 C22 2, 44 8, 64 5 S104 3, 118 6" fill="none" stroke="#FFB020" strokeWidth={4} strokeLinecap="round" pathLength={1} />
            </svg>
          </span>
        </p>
        <p className="lz-sub">당신의 일상에 맞춘 뉴스를 준비했어요.</p>
        </div>
        {/* "내 일상이 뭐지?" 질문에 이어 하루의 틈 장면을 고르는 /start로 진입시킨다. */}
        <Link href="/start" className="lz-find">
          내 일상이 뭔지 모르겠다면, 하루를 같이 떠올려볼까요 <span aria-hidden>→</span>
        </Link>
        </div>
        {/* 헤더 시선 흐름(질문 → 답 → 다음 행동)의 끝에 네 가지 형식 칩을 둔다. 칩 하나가 곧 버튼이며, 누르면 해당 형식의 소개가 열린다. 처음 방문자에게는 첫 칩에 링이 3번 퍼진다. */}
        <div id="news-formats" className="lz-ways" role="group" aria-label="네 가지 형식 — 눌러서 소개 보기" style={{ scrollMarginTop: 88 }}>
          {/* 칩과 화살표는 한 덩어리(.lz-flow, 줄바꿈 없음) — 좁은 화면에서도 "읽기 → 웹툰 → 듣기 → 영상"이 항상 한 줄로 이어져 보인다. */}
          <div className="lz-flow">
          {WAYS.map((w, i) => {
            const WayIcon = w.icon;
            return (
              <Fragment key={w.label}>
                {/* 칩 사이 손그림 화살표 — 읽기 → 웹툰 → 듣기 → 영상으로 "이어서 골라 볼 수 있다"는 흐름을 보여 준다. 순서대로 한 번 그려진다. */}
                {i > 0 && (
                  <svg className="lz-way-arrow" viewBox="0 0 20 12" aria-hidden>
                    <path className="lz-way-arrow-p" style={{ animationDelay: `${0.5 + i * 0.18}s` }} d="M1.5 6.4 C5 5.2, 9 7, 17 6 M13 2.2 L17.4 6 L13.2 9.8" fill="none" stroke="#8fb0ee" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
                    {/* 흘러가는 불빛 — 앞 칩이 켜진 직후 이 화살표를 따라 다음 칩으로 짧은 진한 선이 지나간다. */}
                    <path className="lz-way-arrow-flow" style={{ animationDelay: `${(i - 1) * 1.2 + 1.4 + 0.55}s` }} d="M1.5 6.4 C5 5.2, 9 7, 17 6" fill="none" stroke="#3d70de" strokeWidth={2.2} strokeLinecap="round" pathLength={1} />
                  </svg>
                )}
                <button
                  type="button"
                  className="lz-way"
                  style={{ '--i': i } as CSSProperties}
                  data-new={!guideSeen && i === 0}
                  onClick={() => openGuide(i)}
                  aria-label={`${w.full} 소개 보기`}
                >
                  <WayIcon size={16} strokeWidth={2} aria-hidden />
                  {w.label}
                </button>
              </Fragment>
            );
          })}
          </div>
          <span className="lz-ways-hint" aria-hidden>
            눌러서 미리 보기
          </span>
        </div>
        </div>
        </div>
      )}

      {variant === 'home' && (
      <header style={{ marginBottom: 18, borderTop: '1px solid #e5e7eb' }}>
        {/* 데이트라인을 "오늘의 지면" 라벨과 한 줄로 합쳐 히어로 이미지 이전의 줄 수를 줄인다. */}
        {/* 헤더 타이포 — 제목("오늘의 이슈, 4가지 시선")은 검색·정체성 때문에 작은 머리글(kicker)로 유지하고, 페인포인트→해결 한 줄(세리프)을 주 카피로 둔다. 핵심 단어만 앰버 밑줄로 강조한다. */}
      </header>
      )}

      <div
        className="lz-paper"
        style={{
          // 지면 — 미색 신문 용지 + 옅은 종이 결. 웹 카드처럼 보이던 둥근 모서리·떠 있는 그림자는 없애고, 바닥에 닿은 얇은 그림자 한 겹만 둔다.
          backgroundColor: PAPER.bg,
          backgroundImage: `${PAPER_FOLD}, ${PAPER_AGE}`,
          ...paperTuneVars(effTune),
          boxShadow: '0 1px 0 rgba(60,50,35,.05), 0 2px 6px -4px rgba(60,50,35,.18)',
          border: `1px solid ${PAPER.edge}`,
          borderRadius: 0,
          padding: 'clamp(22px, 3vw, 34px) clamp(18px, 2.8vw, 32px) clamp(18px, 2.6vw, 28px)',
          color: PAPER.ink,
        }}
      >
        {/* 지면 안의 제호 줄 — 왼쪽 구역 제목(날짜 지면), 가운데 제호, 오른쪽 날짜 이동·전체 보기. */}
        {/* 제호에는 'AI' 표기를 쓰지 않는다(2026-12-16 사용자 결정). */}
        {/* 제호 양옆 '귀(ear)' — 실제 신문 1면처럼 왼쪽엔 발행일, 오른쪽엔 오늘의 지면 안내를 작은 상자로 둔다. 넓은 화면에서만 보인다. */}
        <div className="lz-np" aria-hidden>
          <span className="lz-ear lz-ear-l">
            <span className="lz-ear-k">오늘의 지면</span>
            <span className="lz-ear-v">{SECTIONS.length}개 면 · 기사 {SECTIONS.reduce((n, _s, i) => n + Math.min(4, pickSection(allItems, i).length), 0)}건</span>
          </span>
          <span className="lz-np-center">
            <span className="lz-np-title">LENS</span>
            <span className="lz-np-sub"><span className="lz-orn" aria-hidden>◆</span>서울경제신문이 만드는 오늘의 지면<span className="lz-orn" aria-hidden>◆</span></span>
          </span>
          <span className="lz-ear lz-ear-r">
            <span className="lz-ear-k">네 가지로 보기</span>
            <span className="lz-ear-v">읽기 · 웹툰 · 듣기 · 영상</span>
          </span>
        </div>
        <div className="lz-mast">
          <div className="lz-mast-l">
            {/* 실제 날짜를 제목으로 사용해 날짜를 넘겨도 제목이 맞도록 한다. 화면에는 지면처럼 연도까지 쓴 날짜를 보인다. */}
            <h2 className="lz-kick"><span className="sr-only">{paperTitle(viewDay ?? hero?.date)}</span><span aria-hidden>{fullPaperDate(viewDay ?? hero?.date)}</span></h2>
          </div>
          {/* 날짜 띠 가운데 파란 막대 — 실제 지면의 sedaily.com 띠 */}
          <span className="lz-mast-bar" aria-hidden>sedaily.com</span>
          {/* 지난 지면 목록 페이지로 이동하는 "전체 보기 →" 링크. /paper는 리다이렉트라 전환 중 빈 화면이 비치므로 지면 날짜로 직접 이동한다. 날짜 이동은 해당 페이지에서 한다. */}
          <div className="flex items-center flex-shrink-0" style={{ gap: 6 }}>
            {/* 실제 서울경제 지면의 날짜 띠 오른쪽 창간일 표기 */}
            <span className="lz-founded" aria-hidden>1960년 8월 1일 창간</span>
            {/* ◀ 어제 · ▶ 다음 날 — 지면이 있는 날만 오가고(주말 등은 건너뜀) 홈에서 바로 갈아 끼운다. 가장 최근이면 ▶, 가장 오래됐으면 ◀가 비활성. */}
            {days.length > 1 && (
              <>
                <button type="button" className="lz-step" aria-label="이전 지면 보기" title="이전 지면" disabled={dayIdx >= days.length - 1} onClick={() => goDay(dayIdx + 1)}>
                  <ChevronLeft size={16} strokeWidth={2.3} />
                </button>
                <button type="button" className="lz-step" aria-label="다음 지면 보기" title="다음 지면" disabled={dayIdx === 0} onClick={() => goDay(dayIdx - 1)}>
                  <ChevronRight size={16} strokeWidth={2.3} />
                </button>
              </>
            )}
            {variant === 'archive' ? headerAction : (
              <Link href={viewDay ?? hero?.date ? `/paper/${viewDay ?? hero?.date}` : '/paper'} className="lz-mast-link flex-shrink-0">
                전체 보기 →
              </Link>
            )}
          </div>
        </div>
        {/* 지면 탭 — 신문 섹션 색인(면 기호 + 섹션명 + 기사 수). */}
        <div className="lz-tabs" role="group" aria-label="지면 고르기">
          {SECTIONS.map((s, i) => {
            const isActive = i === activeTab;
            const name = s.paperSection === '전체' ? '종합' : s.paperSection;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => selectTab(i)}
                aria-pressed={isActive}
                aria-label={s.label}
                className={`lz-tab${isActive ? ' is-active' : ''}`}
              >
                <span className="lz-tab-code" aria-hidden>{String.fromCharCode(65 + i)}1</span>
                <span className="lz-tab-name" aria-hidden>{name}</span>
              </button>
            );
          })}
        </div>

        {!hero ? (
          <div style={{ padding: '48px 20px', textAlign: 'center' }}>
            <p style={{ fontSize: 14, color: PAPER.meta, fontWeight: 600 }}>
              {activeSection.label}을 준비하고 있어요.
            </p>
          </div>
        ) : (
        <>
        <div className="lz-book" ref={bookRef}>
          <div key={`${activeTab}-${dayIdx}`} className="lz-turn" style={{ ['--dir' as string]: turnDir }}>
            {pageBody(sectionArticles)}
          </div>
        </div>
        </>
        )}
      </div>

      {variant === 'home' && (
        <PaperTuner tune={tune} onChange={setTune}
          looks={(Object.keys(LOOKS) as LookKey[]).map((k) => ({ key: k, label: LOOKS[k].label.split(' — ')[0] }))}
          look={look} onLook={(k) => pickLook(k as LookKey)} />
      )}
      {showGuide && <LensFormatGuide initialIndex={guideIndex} onClose={closeGuide} onGo={heroHref ? goToFormat : undefined} />}
    </section>
  );
}
