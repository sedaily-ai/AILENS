import { PAPER_TUNE_CREAM, type PaperTune } from '../PaperTuner';

// 지면 팔레트(2026-12-16 시안 B "모던 프리미엄 지면") — 미색 종이 + 먹색 잉크 + 짙은 남색 강조 하나.
// 차가운 Tailwind 회색(#6b7280 등)과 CI 파랑을 지면 안에서 걷어내 색온도를 따뜻한 쪽으로 통일한다.
export const PAPER_BASE = {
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
export type PaperColors = { -readonly [K in keyof typeof PAPER_BASE]: string };

// 디자인 시안 비교용 룩(2026-12-16) — 홈 주소에 ?look=ft|economist|retro 를 붙이면 지면 색·질감·제목 서체만 바꿔 같은 기사로 비교한다.
// 기본(base)은 지금 시안 B. 다른 룩은 레퍼런스의 "방향"만 빌린 것이며 각 매체의 로고·서체·이름은 쓰지 않는다.
export type LookKey = 'base' | 'ft' | 'economist' | 'retro' | 'real';
export const LOOKS: Record<LookKey, { label: string; paper?: Partial<PaperColors>; tune?: PaperTune; css?: (P: PaperColors) => string }> = {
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
export const PAPER_GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .22 0 0 0 .18 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
// 인쇄물 톤 — 사진 채도를 살짝 낮추고 따뜻하게(원본 이미지는 그대로, 표시만).
// 레트로(2026-12-16 B-4) — 종이 접힌 자국(가로 가운데) + 가장자리 누렇게 바램 + 종이 결.
// 세기는 모두 CSS 변수(--pt-*)로 받는다. 기본값은 PAPER_TUNE_DEFAULTS, 로컬에서 ?tune=1 로 열면 조절 패널(PaperTuner)이 값을 바꾼다.
export const PAPER_FOLD = 'linear-gradient(to bottom, transparent calc(50% - 1px), rgba(70,55,30,var(--pt-fold)) 50%, rgba(255,252,240,calc(var(--pt-fold) * 5)) calc(50% + 1px), transparent calc(50% + 3px))';
export const PAPER_AGE = 'radial-gradient(ellipse 85% 75% at 50% 45%, transparent 55%, rgba(176,142,82,var(--pt-age)) 100%)';
