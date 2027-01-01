'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { displayHeadline } from '@ailens/domain';
import Image from 'next/image';
import Link from 'next/link';
import { ArticlePending } from '@/shared/ui/effects/ArticlePending';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchLensPosts, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { kstDateTimeLabel } from '@/shared/lib/date/date';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import { lensPath } from '@ailens/domain';
import { useServerSeededList } from '@/shared/hooks/useServerSeededList';
import styles from './HomePaper.module.css';
import { PaperGraphic } from './PaperGraphic';
import { PaperBundles } from './PaperBundles';
import { PhotoFormats, ARTICLE_LENSES_CSS } from './ArticleLenses';
import { PaperTakes, PAPER_TAKES_CSS } from './PaperTakes';
import type { EditorPicks } from '../../lib/editorPicks';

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
    paper: { bg: 'var(--lens-panel, #fbfaf6)', edge: '#d9d7d0', ink: 'var(--lens-ink, #111111)', inkSoft: 'var(--lens-ink, #262626)', meta: 'var(--lens-muted, #666666)', rule: 'var(--lens-ink, #111111)', hair: 'var(--lens-rule, #b9b9b9)', accent: 'var(--lens-ink, #111111)', brand: 'var(--lens-link, #1a5fb4)', photoBg: '#dddddd' },
    tune: { grain: 0.38, fold: 0, age: 0.05, ink: 0.2, gray: 0, sepia: 0, contrast: 1.02, dot: 0 },
    css: (P) => `
      .lz-np-title { font-family: inherit; font-weight: 900; letter-spacing: -.02em; font-size: clamp(40px, 5.6vw, 64px); }
      .lz-np-sub { letter-spacing: .1em; }
      .lz-orn { display: none; }
      .lz-ear { border: 1px solid ${P.meta}; padding: 6px 9px; }
      .lz-ear-k { color: ${P.ink}; }
      /* 제목 서체는 톱·2~4번·오른쪽 단 모두 같은 명조 한 가지로(2026-12-16 사용자 지적: 좌상단만 달라 보임) */
      .sp-lead-h, .sp-second-h, .sp-side-h { font-family: 'Noto Serif KR', serif; color: ${P.ink}; }
      .sp-lead-h { font-weight: 800; letter-spacing: -.055em; font-size: clamp(30px, 3.6vw, 44px); line-height: 1.2; border-bottom: none; padding-bottom: 8px; }
      /* 종이 한 장 — 뒤에 한 장 더 깔린 듯한 겹침, 가장자리 살짝 어두움, 바닥에 닿는 넓고 옅은 그림자 */
      /* 2026-12-16 그림자가 깊다는 피드백 — 겹침 3px·가장자리 어두움·바닥 그림자 모두 절반 이하로 */
      /* 2026-12-21 입체감을 조금 더 — 뒤에 두 장이 어긋나 깔림, 왼쪽 위에서 빛이 들고 오른쪽 아래로 옅게 어두워짐, 아래 모서리가 들린 듯한 그림자. 종이 결도 조금 진하게. */
      .lz-paper { box-shadow:
          inset 0 0 70px rgba(110,100,80,.05),
          inset 0 1px 0 rgba(255,255,255,.9),
          0 1px 2px rgba(0,0,0,.05),
          4px 4px 0 -1px #f6f4ee, 4px 4px 0 0 #e2dfd6,
          8px 8px 0 -1px #f1eee6, 8px 8px 0 0 #dcd8cd,
          0 18px 26px -20px rgba(30,25,15,.30),
          0 34px 40px -36px rgba(30,25,15,.32) !important; border-color: ${P.edge} !important; }
      .lz-paper { isolation: isolate; }
      .lz-paper::before { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: -1;
          background: linear-gradient(135deg, rgba(255,255,255,.55) 0%, rgba(255,255,255,0) 38%, rgba(0,0,0,0) 62%, rgba(110,90,60,.07) 100%); }
      /* 사진 — 인쇄 잉크처럼 채도 약간 낮추고, 종이에 찍힌 경계(안쪽 1px 선) */
      .sp-ht img { filter: saturate(.9) contrast(1.03) !important; }
      .sp-photo-cap, .sp-byline { font-family: inherit; }
      .sp-lead-row { border-bottom: 1px solid ${P.rule}; padding-top: 6px; }
      .sp-deck-box { background: transparent; color: ${P.ink}; border-top: 1px solid ${P.rule}; border-bottom: 1px solid ${P.rule}; padding: 3px 0; align-self: stretch; text-align: center; font-size: 12px; }
      .sp-deck-line { padding-left: 0; font-family: 'Noto Serif KR', serif; font-size: 14.5px; font-weight: 700; letter-spacing: -.04em; line-height: 1.55; }
      .sp-deck-line::before { content: none; }
      .sp-body { font-size: 12.5px; line-height: 1.62; letter-spacing: -.03em; color: #1a1a1a; }
      .sp-p { text-indent: .5em; }
      .sp-more { display: none; }
      .sp-byline { text-align: right; font-size: 11px; color: #444; }
      .sp-second-h, .sp-side-h { font-weight: 700; letter-spacing: -.05em; text-align: center; }
      .sp-second-h { font-size: clamp(19px, 1.9vw, 23px); }
      .sp-side-h { font-size: clamp(21px, 2vw, 26px); }
      .sp-second-line { color: ${P.ink} !important; font-weight: 700 !important; }
      .sp-side-deck { border-left: none; padding-left: 0; font-family: 'Noto Serif KR', serif; font-size: 14px; font-weight: 700; letter-spacing: -.04em; }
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
// 홈 카드의 두 줄 소개 — 본문 앞부분. 본문이 없으면 부제를 쓴다.
function cardExcerpt(l: CmsLens): string {
  return (bodySentences(l).join(' ') || deckLines(l.context).join(' ')).slice(0, 160);
}
// 지면 칸에 맞춰 본문 일부만 — 글자 수 예산(budget) 안에서 문단을 앞에서부터 담고, 넘치는 문단은 문장 끝에서 자른다.
// 다 꺼내면 지면이 기사 전문처럼 길어져서(2026-12-21 피드백) 칸마다 예산을 둔다. 나머지는 rest로 넘겨 다음 칸이 이어 쓴다.
function fitParas(paras: string[], budget: number): { take: string[]; rest: string[] } {
  const take: string[] = [];
  let used = 0;
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (used + p.length <= budget) { take.push(p); used += p.length; continue; }
    const sents = p.match(/.+?[.!?。]["”’)]*(?=\s|$)\s*|.+$/g) ?? [p];
    let part = '';
    let k = 0;
    while (k < sents.length && used + part.length + sents[k].length <= budget) { part += sents[k]; k++; }
    if (part.trim()) take.push(part.trim());
    const left = sents.slice(k).join('').trim();
    return { take, rest: [...(left ? [left] : []), ...paras.slice(i + 1)] };
  }
  return { take, rest: [] };
}
// 칸별 글자 수 예산 — 톱 부제 옆, 톱 사진 아래(2단), 둘째·셋째 기사, 오른쪽 톱(사진 있을 때/없을 때)
// 톱·둘째·셋째는 글을 넉넉히 주고 칸 높이에 맞춰 아래를 흐리게 끊는다(.sp-fill). 오른쪽 톱만 글자 수로 자른다.
const FIT = { lead: 900, second: 600, sidePhoto: 170, sideNoPhoto: 420 };
// 칸 높이를 채우는 본문(2026-12-21) — 칸이 정한 높이를 줄 높이의 배수로 내려 맞춰(--fill-h) 항상 온전한 줄에서 끊고,
// 넘치는 글이 있을 때만 마지막 줄을 흐리게 하고 "기사 계속 ▸"를 보인다(종이 신문의 "○면에 계속"). 칸 크기가 바뀌면 다시 잰다.
// 표시만 바꾸는 DOM 조작이라 상태를 두지 않는다(리렌더 없음). "기사 계속"은 visibility로만 숨겨 자리를 지켜 레이아웃이 흔들리지 않게 한다.
function FillBody({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const contRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const cont = contRef.current;
    if (!el || !cont) return;
    const measure = () => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
      const box = el.clientHeight;
      const lines = Math.max(1, Math.floor((box + 1) / lh));
      const more = el.scrollHeight > box + 1;
      el.style.setProperty('--fill-h', `${lines * lh}px`);
      el.dataset.more = more ? '1' : '0';
      cont.style.visibility = more ? 'visible' : 'hidden';
      // 줄 배수로 내려 맞추고 남은 틈(1줄 미만)만큼 "기사 계속"을 끌어올려 흐린 줄 바로 아래 붙인다.
      cont.style.transform = `translateY(${-Math.max(0, box - lines * lh)}px)`;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <span ref={ref} className="sp-body sp-fill">{children}</span>
      <span ref={contRef} className="sp-cont" aria-hidden style={{ visibility: 'hidden' }}>기사 계속 ▸</span>
    </>
  );
}
const lensFormats = (l: CmsLens) => (l.lenses ?? []).map((f) => f.label);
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
import { completeFirst } from '@/features/news-feed/lib/readyFormats';
import type { RestDay } from '@/shared/lib/content/homeEdition';
import { PaperDashboard } from './PaperDashboard';
import { PaperTimeMachine } from './PaperTimeMachine';
import { PAPER_TUNE_CREAM, paperTuneVars, usePaperTune, type PaperTune } from './PaperTuner';

/** 지면 '묶음' 보기 공개 여부. 공개 전에는 버튼을 COMING SOON 으로 흐리게 두고 누를 수 없게 한다. */
const BUNDLE_OPEN = false;

export function LensPreviewSection({ initialItems, variant = 'home', paperDates, headerAction, intro, tail, side, below, restDay = null, editorPicks }: { /** 에디터 톡 카드의 문장. 에디터 톡 화면과 같은 값이다. */ editorPicks?: EditorPicks; /** 홈 기사 카드 오른쪽 칸(좁은 화면은 카드 아래). */ side?: ReactNode; /** 신문이 없는 날의 홈이면 그날 정보. 날짜와 안내 문구를 바꾼다. */ restDay?: RestDay | null; /** 에디터 톡 아래, 홈 지면의 마지막 구역. 지면 날짜를 받는다. */ tail?: (date: string) => ReactNode; /** 기사 카드와 에디터 카드 사이에 넣는 구역. */ below?: (date: string) => ReactNode; /** 홈 지면 위 소개 영역(장면 카드). FeedPage가 조립해 넘긴다. */ intro?: ReactNode; initialItems?: CmsLens[]; variant?: 'home' | 'archive'; /** 날짜 띠의 "전체 보기" 자리에 들어가는 요소(지난 지면은 날짜 선택 달력). */ headerAction?: ReactNode; /** 홈 헤더 ◀ ▶로 넘길 수 있는 지면 날짜(최신순, 첫 값 = 지금 보여 주는 날). 없으면 화살표를 그리지 않는다. */ paperDates?: string[] }) {
  // 4개 지면 탭(전체·증권·산업·시그널)이 각각 최신 4건씩만 쓴다 — 최신 100건이면 각 지면 8건 이상 확보. 이 섹션은 bullets를 안 읽어 SSR 요약본으로 충분하다.
  const items = useServerSeededList<CmsLens[], null>(initialItems, null, () => fetchLensPosts(100), (data) => data.length > 0 /* 빈 응답으로 SSR 프리페치 결과를 덮지 않는다 */);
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
  const homePaper = variant === 'home' && look === 'real';
  const PAPER: PaperColors = { ...PAPER_BASE, ...LOOKS[look].paper };
  // 지면 기사는 항상 레터 탭(첫 탭)으로 연다. /start에서 고른 형식으로 여는 개인화(12/16)는 2026-12-21 사용자 결정으로 뺐다.
  const articleHref = (l: CmsLens) => lensPath(l);
  const effTune = tune;
  // 탭으로 지면을 고르면 고른 지면 안의 기사 4건(히어로 1 + 작은 카드 3)이 신문 1면처럼 동시에 보인다.
  const [activeTab, setActiveTab] = useState(0);
  // 지면 보기 방식 — 1건(기존 면별 기사) / 묶음(여러 기사를 한 주제로 묶은 이야기, 시안).
  const [paperMode, setPaperModeState] = useState<'single' | 'bundle'>('single');
  // 묶음 이야기를 보고 돌아와도 고른 보기 방식이 유지되게 기억한다(이 기기에서만).
  useEffect(() => {
    try {
      // 묶음은 COMING SOON(2026-12-21) — 예전에 묶음을 골라 둔 기기도 1건으로 연다. 공개하면 아래 BUNDLE_OPEN 을 켠다.
      if (BUNDLE_OPEN && localStorage.getItem('lens-paper-mode') === 'bundle') void Promise.resolve().then(() => setPaperModeState('bundle'));
    } catch { /* 저장소 차단 시 기본값 */ }
  }, []);
  function setPaperMode(m: 'single' | 'bundle') {
    setPaperModeState(m);
    try { localStorage.setItem('lens-paper-mode', m); } catch { /* 무시 */ }
  }
  /** 홈 대표 자리에 세운 기사의 순번. 면이나 날짜를 바꾸면 첫 기사로 돌아간다. */
  const [articleAt, setArticleAt] = useState(0);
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
      setArticleAt(0);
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

  // 지난 날을 보는 중이면 그 날 데이터(받는 동안엔 직전 화면을 흐리게 둔다).
  const viewDay = dayIdx > 0 ? days[dayIdx] : undefined;
  const allItems = (viewDay && pastItems[viewDay]) || items;

  // 탭 전환 방향에 따라 지면이 넘어가는 모션 방향을 정한다(오른쪽 탭이면 왼쪽으로).
  function selectTab(i: number) {
    if (i === activeTab) return;
    setTurnDir(i > activeTab ? 1 : -1);
    setActiveTab(i);
    setArticleAt(0);
  }

  // 탭(지면) 하나 안의 기사 최대 4건 — display_order가 있으면 같은 날짜 안에서 오름차순, 날짜는 최신 우선.
  // 이 4건을 "히어로 1 + 작은 카드 3"으로 동시에 보여 준다.
  const activeSection = SECTIONS[activeTab];
  const picked = pickSection(allItems ?? [], activeTab);
  // 같은 날짜 안에서만 네 형식을 모두 갖춘 글을 먼저 보인다.
  const sectionArticles = homePaper ? completeFirst(picked) : picked;

  const hero = sectionArticles[0] ?? null;
  // 신문이 없는 날은 띠에 그날 날짜를 쓰고, 지난 지면 링크는 가장 최근 지면으로 보낸다.
  const shownDate = viewDay ?? restDay?.day ?? hero?.date;
  const issueDate = viewDay ?? restDay?.paper ?? hero?.date;
  if (!items?.length || !allItems?.length) return null;

  // 한 면의 내용을 그리는 함수. 날짜 전환 중 두 날짜의 면을 동시에 그려야 해서 분리했다.
  // 2026-12-16 시안 B-2 — 서울경제 종이 지면 1면(e-Paper)과 같은 구성으로 조판한다.
  //  왼쪽 넓은 단(main): ①톱기사 큰 제목 → [부제 단 | 톱기사 사진] → ②③ 둘째·셋째 기사(가운데 제목 + [부제 | 사진])
  //  오른쪽 좁은 단(side): ④오른쪽 톱(명조 제목·사진·부제). 한 면 = 기사 4건(①~④)만 담는다.
  //  오른쪽 단 아래: 타임머신(같은 날짜의 10·20·30년 전 서울경제 1면). 다른 면 톱기사 색인은 2026-12-16 사용자 요청으로 뺐다.
  //  기사 배치: sa[0]=톱기사, sa[1]·sa[2]=왼쪽 단 아래 기사, sa[3]=오른쪽 톱. 기사마다 자기 사진만 붙인다.
  const pageBody = (sa: CmsLens[]) => {
    const h = sa[0];
    if (!h) return null;
    // 홈은 대표 기사 중심의 대시보드로, 지난 지면은 아래의 신문 조판으로 보인다.
    if (homePaper) return <PaperDashboard posts={sa} at={articleAt} titleOf={paperHeadline} excerptOf={cardExcerpt} side={side} />;
    const hHref = articleHref(h);
    // 사진은 반드시 그 기사 자신의 사진만 쓴다. 다른 기사 사진을 톱기사 옆에 두면 그 기사 사진으로 오해된다(2026-12-16, 산업면에서 확인).
    // 한 면 안에서 같은 사진은 한 번만 — 읽는 순서(톱 → 둘째·셋째 → 오른쪽 톱)로 먼저 나온 기사에만 붙이고, 뒤 기사는 사진 없이 제목형으로 둔다(2026-12-21).
    const seen = new Set<string>();
    const once = (u: string | null) => { if (!u || seen.has(u)) return null; seen.add(u); return u; };
    const photo = once(pickLensPhoto(h));
    const seconds = sa.slice(1, 3);
    const secondPhotos = seconds.map((x) => once(pickLensPhoto(x)));
    const sideTop = sa[3] ?? null;
    const sidePhoto = sideTop ? once(pickLensPhoto(sideTop)) : null;
    const leadFit = fitParas(bodySentences(h), FIT.lead);
    // ②③ 둘째·셋째 기사 — 2단으로 나란히(제목 → 사진 → 부제). 왼쪽 단 안에서 오른쪽 단과 높이를 맞춘다.
    const secondStories = seconds.length > 0 && (
      <div className="sp-seconds">
        {seconds.map((second, si) => {
          const sp = secondPhotos[si];
          return (
            <Link key={second.id} href={articleHref(second)} prefetch className="sp-second">
              <span className="sp-second-h">{paperHeadline(second.headline)}</span>
              {sp && (
                <span className="sp-second-img sp-ht">
                  <Image src={sp} alt={paperHeadline(second.headline)} fill sizes="(max-width: 900px) 100vw, 380px"
                    style={{ objectFit: 'cover' }} />
                  <PhotoFormats quiet href={articleHref(second)} formats={lensFormats(second)} />
                </span>
              )}
              <PaperGraphic post={second} />
              {deckLines(second.context).slice(0, 1).map((line, k) => (
                <span key={k} className="sp-deck-line sp-second-line">{line}</span>
              ))}
              <FillBody>{fitParas(bodySentences(second), FIT.second).take.map((t, k) => <span key={k} className="sp-p">{t}</span>)}</FillBody>
              <span className="sp-byline">{kstDateTimeLabel(second.published_at) ?? second.date.replaceAll('-', '.')}</span>
              <ArticlePending />
            </Link>
          );
        })}
      </div>
    );
    return (
      <div className="sp-page">
        <div className="sp-main">
          <Link href={hHref!} prefetch data-lead-article className="sp-lead-h lz-h">
            {paperHeadline(h.headline)}
            <ArticlePending />
          </Link>
          {/* ② 부제 단 + 사진 뉴스 */}
          <div className={`sp-lead-row${photo ? '' : ' no-photo'}`}>
            <Link href={hHref!} prefetch className="sp-deck-col">
              <span className="sp-deck-box">{activeSection.label}</span>
              <span className="sp-deck-lines">
                {deckLines(h.context).map((line, k) => (
                  <span key={k} className="sp-deck-line">{line}</span>
                ))}
              </span>
              {!photo && <PaperGraphic post={h} />}
              <FillBody>{leadFit.take.map((t, k) => <span key={k} className="sp-p">{t}</span>)}</FillBody>
              <span className="sp-byline">{kstDateTimeLabel(h.published_at) ?? h.date.replaceAll('-', '.')}</span>
              <span className="sp-more">기사 전문 <span aria-hidden>→</span></span>
              <ArticlePending />
            </Link>
            {photo && (
              <Link href={hHref!} prefetch className="sp-photo">
                <span data-hero-img className="sp-photo-img sp-ht">
                  <Image src={photo} alt={paperHeadline(h.headline)} fill loading={variant === 'home' ? 'eager' : undefined} sizes="(max-width: 900px) 100vw, 560px"
                    style={{ objectFit: 'cover', objectPosition: 'center' }} />
                  <PhotoFormats href={hHref!} formats={lensFormats(h)} />
                </span>
                <PaperGraphic post={h} />
                <ArticlePending />
              </Link>
            )}
          </div>
          {secondStories}
        </div>

        <div className="sp-side">
          {/* ④ 오른쪽 톱 — 명조 제목 */}
          {sideTop && (
            <Link href={articleHref(sideTop)} prefetch className="sp-side-top">
              <span className="sp-side-h">{paperHeadline(sideTop.headline)}</span>
              {sidePhoto && (
                <span className="sp-side-img sp-ht">
                  <Image src={sidePhoto} alt={paperHeadline(sideTop.headline)} fill sizes="(max-width: 900px) 100vw, 360px"
                    style={{ objectFit: 'cover' }} />
                  <PhotoFormats quiet href={articleHref(sideTop)} formats={lensFormats(sideTop)} />
                </span>
              )}
              <PaperGraphic post={sideTop} />
              {sideTop.context && <span className="sp-side-deck">{sideTop.context.replace(/■/g, ' ').trim()}</span>}
              <span className="sp-body">
                {fitParas(bodySentences(sideTop), sidePhoto ? FIT.sidePhoto : FIT.sideNoPhoto).take.map((t, k) => <span key={k} className="sp-p">{t}</span>)}
              </span>
              <span className="sp-byline">{kstDateTimeLabel(sideTop.published_at) ?? sideTop.date.replaceAll('-', '.')}</span>
              <ArticlePending />
            </Link>
          )}
          {/* ⑤ 타임머신 — 오른쪽 단 아래 빈 곳에 같은 날짜의 10·20·30년 전 서울경제 1면. */}
          <PaperTimeMachine date={h.date} colors={PAPER} />
        </div>
      </div>
    );
  };

  return (
    <section className={variant === 'home' ? 'lz-home' : undefined} style={{ padding: variant === 'home' ? 0 /* 위 간격은 바로 위 캐러셀의 아래 여백이 정한다 */ : 'clamp(28px, 4vw, 40px) 0 0' }}>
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
        ${ARTICLE_LENSES_CSS}
        ${PAPER_TAKES_CSS}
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
        .lz-ear-l { justify-self: start; }
        .lz-ear-k { font-size: 10px; font-weight: 700; letter-spacing: .16em; color: ${PAPER.meta}; }
        .lz-ear-v { font-family: 'Noto Serif KR', serif; font-size: 12.5px; font-weight: 600; line-height: 1.4; color: ${PAPER.inkSoft}; word-break: keep-all; }
        @media (max-width: 760px) { .lz-ear { display: none; } .lz-np { grid-template-columns: 1fr; } .lz-np-center { grid-column: 1; } }
        .lz-np-title { display: block; font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: clamp(30px, 4.6vw, 46px); line-height: 1; letter-spacing: .12em; color: ${PAPER.ink}; }
        .lz-orn { display: inline-block; margin: 0 .8em; font-size: 8px; vertical-align: 2px; letter-spacing: 0; color: ${PAPER.meta}; }
        .lz-np-sub { display: block; margin-top: 8px; font-size: 12px; font-weight: 600; letter-spacing: .22em; color: ${PAPER.meta}; }
        .lz-mast { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 12px; padding: 6px 0; margin-bottom: 0; position: relative;
          border-top: 2px solid ${PAPER.rule}; border-bottom: 1px solid ${PAPER.rule}; }
        .lz-mast::before { content: ''; position: absolute; left: 0; right: 0; top: -5px; border-top: 1px solid ${PAPER.rule}; }
        .lz-mast-l { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
        .lz-mast > :last-child { justify-self: end; }
        .lz-founded { margin-right: 10px; padding-right: 12px; border-right: 1px solid ${PAPER.hair}; font-size: 11.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; white-space: nowrap; }
        @media (max-width: 1100px) { .lz-founded { display: none; } }
        .lz-mast-link { color: ${PAPER.ink}; font-size: 13.5px; font-weight: 700; text-decoration: none; margin-left: 6px; border-bottom: 1px solid transparent; }
        .lz-mast-link:hover { border-bottom-color: ${PAPER.ink}; }
        /* 지면 탭(2026-12-16 시안 B) — 신문 섹션 색인처럼 4칸 고정 그리드. 칸마다 섹션명(명조).
           선택된 칸은 위쪽 남색 굵은 띠 + 살짝 짙은 종이색, 칸 사이는 세로 가는 괘선. */
        /* 면 색인(2026-12-16 B-3) — 큰 4칸 탭 대신 실제 지면의 면 표시처럼 한 줄 글자. 선 두께 체계: 굵은선 2px(제호 아래)만, 나머지는 1px.
           선택된 면 = 먹색 굵은 글자 + 글자 폭만큼 1.5px 밑줄(배경색·굵은 띠 없음). */
        .lz-tabbar { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin: 0 0 20px; border-bottom: 1px solid ${PAPER.hair}; }
        .lz-tabbar .lz-tabs { margin: 0; border-bottom: 0; min-width: 0; }
        .lz-bundle-label { margin: 0; padding: 11px 0 10px; font-size: 14.5px; font-weight: 800; color: ${PAPER.ink}; letter-spacing: -.015em; }
        .lz-insert { position: relative; animation: lzInsert .55s cubic-bezier(.2,.8,.2,1) both; transform-origin: 50% 0; }
        @keyframes lzInsert { from { opacity: 0; transform: translateY(18px) rotate(-.6deg); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .lz-insert { animation: none; } }
        @media (max-width: 560px) { .lz-bundle-sub { display: none; } }
        .lz-mode { display: inline-flex; flex: none; margin-bottom: 7px; border: 1px solid ${PAPER.ink}; }
        .lz-mode button { font: inherit; font-size: 12.5px; font-weight: 700; padding: 4px 12px; border: 0; background: transparent; color: ${PAPER.ink}; cursor: pointer; }
        .lz-mode button + button { border-left: 1px solid ${PAPER.ink}; }
        .lz-mode button[aria-pressed='true'] { background: ${PAPER.ink}; color: #f5f1e8; }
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
        /* 칸 높이에 맞춰 본문 채우기(2026-12-21) — 넓은 화면: 본문은 자기 크기를 주장하지 않고(contain: size) 남은 높이를 채운 뒤 아래를 흐리게.
           톱은 사진 높이, 둘째·셋째는 두 칸 중 긴 쪽에 맞춰 바닥선이 맞는다. 좁은 화면: 8줄까지만. */
        .sp-fill { overflow: hidden; max-height: calc(1.62em * 8); }
        /* 넘칠 때만: 온전한 줄까지(--fill-h)만 보이고 마지막 한 줄 반을 흐리게. 그 아래는 잘라 낸다. */
        .sp-fill[data-more='1'] { -webkit-mask-image: linear-gradient(#000 calc(var(--fill-h, 100%) - 2.2em), transparent var(--fill-h, 100%)); mask-image: linear-gradient(#000 calc(var(--fill-h, 100%) - 2.2em), transparent var(--fill-h, 100%)); }
        .sp-cont { display: block; margin-top: -8px; text-align: right; font-size: 11px; font-weight: 700; letter-spacing: .04em; color: ${PAPER.meta}; }
        a:hover .sp-cont, a:focus-visible .sp-cont { color: ${PAPER.accent}; }
        /* 외톨이 단어 방지 — 문단 마지막 줄에 한두 글자만 남지 않게 줄바꿈을 고르게 */
        .sp-p { text-wrap: pretty; }
        @media (min-width: 640px) {
          .sp-fill { contain: size; flex: 1 1 0; max-height: none; min-height: calc(1.62em * 6); }
          .sp-second .sp-fill { min-height: calc(1.62em * 7); }
        }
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
        /* 신문 본문 — 명조, 양끝 맞춤, 문단 첫 줄 들여쓰기. 2단 본문은 단 사이 가는 괘선.
           word-break: keep-all — break-all이면 "4.0%"가 "4. / 0%"로, 단어가 음절 중간에서 끊겼다(2026-12-20). 긴 영문·URL만 overflow-wrap으로 넘긴다. */
        .sp-body { display: block; font-family: 'Noto Serif KR', serif; font-size: 13.5px; line-height: 1.72; letter-spacing: -.02em; color: #2e2a24; text-align: start; word-break: keep-all; overflow-wrap: break-word; line-break: strict; }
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
        .lz-head { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
        .lz-intro-text { min-width: 0; }
        .lz-sub { margin: 0; font-size: clamp(14px, 3.4vw, 15.5px); font-weight: 600; line-height: 1.6; color: #4b5563; word-break: keep-all; text-wrap: balance; animation: lz-lead-in .6s cubic-bezier(.22,.8,.22,1) .08s both; }
        @keyframes lz-lead-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes lz-mark-draw { to { stroke-dashoffset: 0; } }
        .lz-find { display: inline-block; margin-top: 8px; font-size: 13.5px; font-weight: 500; color: #3d70de; text-decoration: none; border-bottom: 1px solid rgba(61,112,222,.3); padding-bottom: 1px; word-break: keep-all; transition: color .15s ease, border-color .15s ease; }
        .lz-find:hover { color: #3260c8; border-color: #3260c8; }
        @media (prefers-reduced-motion: reduce) { .lz-lead, .lz-sub { animation: none; } .lz-mark-line path { animation: none; stroke-dashoffset: 0; } }

        /* 지면 위 소개 영역 톤 정리(2026-12-16) — 노란 물결 밑줄을 걷어내고 지면과 같은 먹색·회색 선으로. 형식 칩 4개와 안내 팝업은 2026-12-16 제거. */
        .lz-lead { color: #111; }
        .lz-mark-line { display: none; }
        .lz-sub { color: #444; font-weight: 500; }
        .lz-find { color: #111; font-weight: 600; border-bottom-color: #999; }
        .lz-find:hover { color: #111; border-bottom-color: #111; }
        .lz-issue .lz-h { transition: color .18s ease; }
        .lz-issue:hover .lz-h { color: ${PAPER.accent}; }
        .lz-issue [data-hero-img] img { transition: transform .5s cubic-bezier(.22,.8,.22,1); }
        .lz-issue:hover [data-hero-img] img { transform: scale(1.03); }
        ${LOOKS[look].css?.(PAPER) ?? ''}
        @media screen and (max-width: 899px) {
          .lz-home .lz-np { display:none; }
          .lz-home .lz-mast { padding:1px 0; gap:4px; }
          .lz-home .lz-mast > :last-child { gap:0 !important; }
          .lz-home .lz-kick { font-size:clamp(12px, 3.75vw, 15px); letter-spacing:-.035em; }
          .lz-home .lz-step { width:44px; height:44px; border:0; }
          .lz-home .lz-step svg { width:20px; height:20px; }
          .lz-home .lz-mast-link { display:inline-flex; align-items:center; min-height:44px; margin-left:2px; font-size:13px; }
          .lz-home .lz-tabbar { margin-bottom:16px; }
          .lz-home .lz-tab { min-height:44px; align-items:center; padding:0 12px; }
          .lz-home .lz-tab-name { font-size:15px; }
          .lz-home .sp-lead-h { min-height:44px; overflow-wrap:anywhere; }
          .lz-home .sp-photo .lv-slip { padding:2px 4px; }
          .lz-home .sp-photo .lv-words { border:0; padding:0; }
          .lz-home .sp-photo .lv-words > span { width:44px; height:44px; color:#fff; }
        }
        @media screen and (max-width: 639px) {
          .lz-home .lz-paper {
            margin-inline:calc(-1 * var(--feed-gutter));
            padding:16px var(--feed-gutter) 24px !important;
            border-inline:0 !important; box-shadow:none !important;
          }
          .lz-home .sp-lead-h { font-size:clamp(23px, 6.5vw, 28px); line-height:1.36; letter-spacing:-.04em; }
          .lz-home .sp-lead-row { reading-flow:grid-rows; }
          .lz-home .sp-photo { grid-row:1; }
          .lz-home .sp-photo-img { aspect-ratio:16 / 9; }
          .lz-home .sp-body { font-size:15px; }
          .lz-home .sp-byline, .lz-home .sp-photo-cap { font-size:13px; }
        }
      `}</style>

      {variant === 'home' && (
        // 소개 영역 — /start의 "하루의 틈" 장면 카드(2026-12-16). 없으면 비운다.
        intro ?? null
      )}

      <div
        id={variant === 'home' ? 'paper' : undefined}
        className={homePaper ? `lz-paper ${styles.front}` : 'lz-paper'}
        style={{
          // 지면 — 미색 신문 용지 + 옅은 종이 결. 웹 카드처럼 보이던 둥근 모서리·떠 있는 그림자는 없애고, 바닥에 닿은 얇은 그림자 한 겹만 둔다.
          backgroundColor: PAPER.bg,
          backgroundImage: `${PAPER_FOLD}, ${PAPER_AGE}`,
          ...paperTuneVars(effTune),
          boxShadow: '0 1px 0 rgba(60,50,35,.05), 0 2px 6px -4px rgba(60,50,35,.18)',
          border: `1px solid ${PAPER.edge}`,
          borderRadius: 0,
          padding: homePaper ? 'clamp(18px, 1.8vw, 26px) clamp(18px, 2vw, 28px) 28px' : 'clamp(22px, 3vw, 34px) clamp(18px, 2.8vw, 32px) clamp(18px, 2.6vw, 28px)',
          color: PAPER.ink,
        }}
      >
        {/* 홈은 헤더 가운데의 LENS가 제호라 여기에 다시 두지 않는다. 지난 지면은 왼쪽에 면수를 둔다. */}
        {!homePaper && <div className="lz-np" aria-hidden>
          <span className="lz-ear lz-ear-l">
            <span className="lz-ear-k">{viewDay ? '지난 지면' : '오늘의 지면'}</span>
            <span className="lz-ear-v">{SECTIONS.length}개 면 · 기사 {SECTIONS.reduce((n, _s, i) => n + Math.min(4, pickSection(allItems, i).length), 0)}건</span>
          </span>
          <span className="lz-np-center">
            <span className="lz-np-title">LENS</span>
            <span className="lz-np-sub"><span className="lz-orn" aria-hidden>◆</span>서울경제신문이 만드는 오늘의 지면<span className="lz-orn" aria-hidden>◆</span></span>
          </span>
        </div>}
        {/* 홈은 날짜 줄을 두지 않는다. 화면 낭독기용 제목만 남긴다. */}
        {homePaper ? <h2 className="sr-only">{restDay ? fullPaperDate(shownDate) : paperTitle(shownDate)}</h2> : <div className="lz-mast">
          <div className="lz-mast-l">
            {/* 실제 날짜를 제목으로 사용해 날짜를 넘겨도 제목이 맞도록 한다. 화면에는 지면처럼 연도까지 쓴 날짜를 보인다. */}
            <h2 className="lz-kick"><span className="sr-only">{restDay ? fullPaperDate(shownDate) : paperTitle(shownDate)}</span><span aria-hidden>{fullPaperDate(shownDate)}</span></h2>
          </div>
          {/* 지난 지면 목록 페이지로 이동하는 "전체보기 →" 링크. /paper는 리다이렉트라 전환 중 빈 화면이 비치므로 지면 날짜로 직접 이동한다. 날짜 이동은 해당 페이지에서 한다. */}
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
            {headerAction ?? (
              <Link href={issueDate ? `/paper/${issueDate}` : '/paper'} className="lz-mast-link flex-shrink-0">
                전체보기 →
                <ArticlePending />
              </Link>
            )}
          </div>
        </div>}
        {/* 화면 맨 아래(SiteFooter)의 같은 이름 링크와 주소가 같다. */}
        {homePaper && (
          <nav className={styles.about} aria-label="서비스 안내">
            <div>
              <Link href="/onboarding" prefetch={false}>서비스 소개</Link>
              <Link href="/about" prefetch={false}>회사소개</Link>
            </div>
          </nav>
        )}
        {!viewDay && restDay?.online?.length ? (
          <section className={styles.online} aria-label="오늘의 온라인 기사">
            <h2>{Number(restDay.day.slice(5, 7))}월 {Number(restDay.day.slice(8))}일 온라인 주요 기사</h2>
            <ul>{restDay.online.map(article => (
              <li key={article.url}><a href={article.url} target="_blank" rel="noopener noreferrer">
                <span>{article.category} · 서울경제 원문 ↗</span>{article.title}
              </a></li>
            ))}</ul>
            <p>아래에서는 최근 AI LENS 지면을 다시 볼 수 있어요.</p>
          </section>
        ) : !viewDay && restDay && (
          <p className={styles.rest}>{Number(restDay.day.slice(5, 7))}월 {Number(restDay.day.slice(8))}일자 AI LENS 지면이 아직 없어요. {restDay.fresh ? '종합은 그날 나온 기사, 나머지 면은 최근 지면에서 다시 골랐어요.' : '최근 지면에서 다시 볼 만한 기사를 골랐어요.'}</p>
        )}
        <div>
        <div className="min-w-0">
        {/* 지면 탭 — 신문 섹션 색인(면 기호 + 섹션명 + 기사 수). */}
        <div className="lz-tabbar">
        {paperMode === 'single' ? (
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
                  <span className="lz-tab-name" aria-hidden>{name}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="lz-bundle-label">묶음 1면<span className="lz-bundle-sub"> · 여러 기사를 한 주제로 묶은 이야기</span></p>
        )}
          {homePaper && paperMode === 'single' && (
            <div className={styles.right}>
            {/* 오늘 날짜가 아니라 지금 보이는 기사들의 지면 날짜. 신문이 없는 날에는 마지막 지면 날짜가 그대로 남는다. */}
            {issueDate && (
              <time dateTime={issueDate}>
                <span className={styles.full}>{fullPaperDate(issueDate)} 지면</span>
                <span className={styles.brief}>{Number(issueDate.slice(5, 7))}.{Number(issueDate.slice(8))} 지면</span>
              </time>
            )}
            {sectionArticles.length > 1 && <div className={styles.pager} role="group" aria-label="대표 기사 넘기기">
              <span aria-live="polite">기사 {articleAt + 1} / {sectionArticles.length}</span>
              <button type="button" aria-label="이전 기사" disabled={articleAt === 0} onClick={() => setArticleAt(articleAt - 1)}><ChevronLeft size={18} aria-hidden /></button>
              <button type="button" aria-label="다음 기사" disabled={articleAt >= sectionArticles.length - 1} onClick={() => setArticleAt(articleAt + 1)}><ChevronRight size={18} aria-hidden /></button>
            </div>}
            </div>
          )}
          {/* 묶음을 열기 전에는 보기 방식 선택을 보이지 않는다. */}
          {BUNDLE_OPEN && (
            <div className="lz-mode" role="group" aria-label="보기 방식">
              <button type="button" aria-pressed={paperMode === 'single'} onClick={() => setPaperMode('single')}>{homePaper ? '기사별' : '1건'}</button>
              <button type="button" aria-pressed={paperMode === 'bundle'} onClick={() => setPaperMode('bundle')}>묶음</button>
            </div>
          )}
        </div>

        {paperMode === 'bundle' ? (
          <div key={`bundle-${dayIdx}`} className="lz-insert">
            <PaperBundles day={viewDay ?? items[0]?.date} C={PAPER} />
          </div>
        ) : !hero ? (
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
        </div>
        {variant === 'home' && hero && below?.(shownDate ?? hero.date)}
        {/* 오늘 지면 한 줄 — 에디터 4명이 오늘 기사에서 고른 문장(홈의 '1건' 모드 오늘 지면에서만). */}
        {variant === 'home' && paperMode === 'single' && hero && (
          <PaperTakes picks={editorPicks} />
        )}
        {variant === 'home' && hero && tail?.(shownDate ?? hero.date)}
      </div>

    </section>
  );
}
