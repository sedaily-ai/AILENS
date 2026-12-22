import type { ReactNode } from 'react';
import type { InterestId } from './data/curations';
import a from './curationArt.module.css';

/**
 * 관심사별 직접 그린 표지(리소 인쇄풍 SVG). 잉크는 시대 사진·지면 색에 맞춰 채도를 낮춘 바랜 5색 — 별색 2~3도, 망점, 판 어긋남, 떨리는 선.
 * 패턴·필터는 <CurationArtDefs/>가 문서에 한 번만 깔고, 각 표지는 url(#ca-…)로 참조한다.
 */
const K = '#1d1a17', PAPER = '#fbf6ea', PINK = '#d8648f', BLUE = '#3a64a8', YEL = '#e8bd45', GRN = '#3a9a6e', ORG = '#dd7440';

export function CurationArtDefs() {
  const dot = (id: string, color: string, size: number, r: number, rot: number) => (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`rotate(${rot})`}><circle cx={size / 2} cy={size / 2} r={r} fill={color} /></pattern>
  );
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
    {dot('ca-b', BLUE, 7, 1.9, 20)}{dot('ca-p', PINK, 6, 1.6, 45)}{dot('ca-y', YEL, 6, 2, 10)}{dot('ca-g', GRN, 6, 1.7, 30)}{dot('ca-k', K, 5, 1.1, 45)}{dot('ca-o', ORG, 6, 1.8, 60)}
    <pattern id="ca-h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><line x1="0" y1="0" x2="0" y2="6" stroke={K} strokeWidth="1.2" /></pattern>
    <filter id="ca-r"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="3" /><feDisplacementMap in="SourceGraphic" scale="2.6" /></filter>
  </defs></svg>;
}

/** 판 어긋남 윤곽선 — 색면보다 살짝 비껴 찍힌 검은 선. */
const Ink = ({ d, dx = 3, dy = -2, color = K, w = 2.4 }: { d: string; dx?: number; dy?: number; color?: string; w?: number }) =>
  <g transform={`translate(${dx},${dy})`} filter="url(#ca-r)"><path className={a.line} d={d} fill="none" stroke={color} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" /></g>;

const ART: Record<InterestId, { bg: string; dark?: boolean; draw: ReactNode }> = {
  car: { bg: '#f3ecdf', draw: <>
    <circle className={a.m} cx="208" cy="96" r="54" fill="url(#ca-y)" /><circle cx="208" cy="96" r="54" fill="none" stroke={ORG} strokeWidth="2" />
    <path className={a.m} d="M0 196H300V300H0Z" fill="url(#ca-b)" />
    <path d="M150 196 L40 300 M150 196 L260 300" stroke={BLUE} strokeWidth="3" />
    <path className={a.road} d="M150 200V300" stroke="#f3ecdf" strokeWidth="5" strokeDasharray="14 16" />
    <g className={a.drive}>
      <path d="M52 182 L64 150 Q70 140 84 139 L152 138 Q164 138 172 148 L190 166 L236 170 Q250 172 252 184 L252 196 L48 196 Z" fill={PINK} />
      <Ink d="M52 182 L64 150 Q70 140 84 139 L152 138 Q164 138 172 148 L190 166 L236 170 Q250 172 252 184 L252 196 L48 196 Z M80 166 L90 148 L124 148 L124 166 Z M132 166 L132 148 L158 148 L174 166 Z" />
      <circle cx="96" cy="196" r="17" fill={K} /><circle cx="96" cy="196" r="7" fill="#f3ecdf" /><circle cx="212" cy="196" r="17" fill={K} /><circle cx="212" cy="196" r="7" fill="#f3ecdf" />
    </g></> },
  christmas: { bg: '#1d2a4a', dark: true, draw: <>
    <rect width="300" height="300" fill="url(#ca-b)" opacity=".5" />
    <ellipse cx="150" cy="300" rx="190" ry="60" fill="#f3ecdf" />
    <path d="M150 70 L208 150 L182 150 L226 210 L196 210 L240 262 L60 262 L104 210 L74 210 L118 150 L92 150 Z" fill={GRN} />
    <path d="M150 70 L208 150 L182 150 L226 210 L196 210 L240 262 L60 262 L104 210 L74 210 L118 150 L92 150 Z" fill="url(#ca-k)" opacity=".3" />
    <Ink d="M150 70 L208 150 L182 150 L226 210 L196 210 L240 262 L60 262 L104 210 L74 210 L118 150 L92 150 Z" dx={-2} dy={2} color="#f3ecdf" w={2} />
    <rect x="138" y="262" width="24" height="22" fill="#a65a2a" />
    <path className={a.twinkle} d="M150 46 l7 16 17 1 -13 11 4 17 -15 -9 -15 9 4 -17 -13 -11 17 -1z" fill={YEL} />
    <g fill={PINK}><circle cx="126" cy="168" r="5" /><circle cx="176" cy="196" r="5" /><circle cx="112" cy="232" r="5" /><circle cx="196" cy="240" r="5" /><circle cx="150" cy="128" r="4" /></g>
    <g fill={YEL}><circle cx="160" cy="176" r="4" /><circle cx="134" cy="210" r="4" /><circle cx="172" cy="252" r="4" /></g>
    <g className={a.snow} fill="#f3ecdf">{[[30, 7, 0, 2.2], [70, 9, -3, 1.6], [250, 8, -1, 2.4], [280, 10, -6, 1.5], [110, 11, -4, 1.8], [220, 9.5, -7, 1.7], [45, 12, -9, 1.4], [190, 8.5, -2, 2]].map(([x, d, dl, r]) =>
      <circle key={x} cx={x} cy="0" r={r} style={{ animationDuration: `${d}s`, animationDelay: `${dl}s` }} />)}</g></> },
  baduk: { bg: '#e9c98e', draw: <>
    <rect x="30" y="40" width="240" height="240" fill="url(#ca-h)" opacity=".12" />
    <g stroke={K} strokeWidth="1.4" filter="url(#ca-r)"><path className={a.line} d={[...Array(9)].map((_, i) => `M50 ${60 + i * 25}H250M${50 + i * 25} 60V260`).join('')} /></g>
    <g fill={K}><circle cx="100" cy="110" r="4" /><circle cx="200" cy="110" r="4" /><circle cx="100" cy="210" r="4" /><circle cx="200" cy="210" r="4" /><circle cx="150" cy="160" r="4" /></g>
    <g fill={K}><circle cx="125" cy="135" r="11.5" /><circle cx="175" cy="135" r="11.5" /><circle cx="150" cy="185" r="11.5" /><circle cx="100" cy="185" r="11.5" /></g>
    <g fill={PAPER} stroke={K} strokeWidth="1.6"><circle cx="150" cy="135" r="11.5" /><circle cx="125" cy="160" r="11.5" /><circle cx="175" cy="185" r="11.5" /><circle cx="200" cy="160" r="11.5" /></g>
    <circle className={`${a.m} ${a.pulse}`} cx="175" cy="160" r="13" fill="url(#ca-p)" />
    <circle cx="175" cy="160" r="11.5" fill={BLUE} />
    <text x="175" y="164.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#f3ecdf" fontFamily="ui-monospace,Menlo,monospace">78</text></> },
  ramen: { bg: '#ffe9d2', draw: <>
    <circle className={a.m} cx="150" cy="170" r="118" fill="url(#ca-p)" opacity=".45" />
    <g className={a.steam} fill="none" stroke={K} strokeWidth="2.4" strokeLinecap="round"><path d="M112 128 q-14 -18 0 -36 q14 -18 0 -36" /><path d="M150 122 q-14 -18 0 -36 q14 -18 0 -36" /><path d="M188 128 q-14 -18 0 -36 q14 -18 0 -36" /></g>
    <path d="M46 162 Q52 250 150 252 Q248 250 254 162 Z" fill={BLUE} />
    <path d="M46 162 Q52 250 150 252 Q248 250 254 162 Z" fill="url(#ca-k)" opacity=".22" />
    <ellipse cx="150" cy="162" rx="104" ry="22" fill={ORG} />
    <g fill="none" stroke={YEL} strokeWidth="3.4" strokeLinecap="round"><path d="M72 160 q10 -9 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" /><path d="M86 168 q10 -9 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" /></g>
    <ellipse cx="196" cy="156" rx="17" ry="9" fill={PAPER} stroke={K} strokeWidth="1.6" /><ellipse cx="198" cy="156" rx="7" ry="5" fill={YEL} />
    <Ink d="M46 162 Q52 250 150 252 Q248 250 254 162 M46 162 Q150 186 254 162" dx={2} dy={2} />
    <path d="M70 206 h160" stroke="#f3ecdf" strokeWidth="3" strokeDasharray="10 8" />
    <path d="M206 40 L236 150 M222 36 L248 148" stroke={K} strokeWidth="3" strokeLinecap="round" /></> },
  baseball: { bg: '#d9ecd8', draw: <>
    <path className={a.m} d="M150 300 L20 170 L150 40 L280 170 Z" fill="url(#ca-g)" opacity=".7" />
    <path className={a.m} d="M150 262 L74 186 L150 110 L226 186 Z" fill={ORG} opacity=".5" />
    <g fill={PAPER} stroke={K} strokeWidth="1.5">{[[150, 262], [74, 186], [226, 186], [150, 110]].map(([x, y]) => <rect key={`${x}${y}`} x={x - 6} y={y - 6} width="12" height="12" transform={`rotate(45 ${x} ${y})`} />)}</g>
    <g className={a.spin}>
      <circle cx="150" cy="140" r="62" fill={PAPER} /><circle cx="150" cy="140" r="62" fill="url(#ca-k)" opacity=".1" />
      <Ink d="M88 140 a62 62 0 1 0 124 0 a62 62 0 1 0 -124 0" dx={-2} dy={2} />
      <path d="M110 92 Q134 140 110 188 M190 92 Q166 140 190 188" fill="none" stroke={PINK} strokeWidth="2.6" />
      <path d="M114 104 l8 -3M119 118 l8 -2M121 132 l8 0M121 148 l8 0M119 162 l8 2M114 176 l8 3M186 104 l-8 -3M181 118 l-8 -2M179 132 l-8 0M179 148 l-8 0M181 162 l-8 2M186 176 l-8 3" stroke={PINK} strokeWidth="2.2" strokeLinecap="round" />
    </g>
    <g fill={YEL} className={a.twinkle}><path d="M40 50 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" /><path d="M250 64 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" /></g></> },
  books: { bg: '#f1e6f2', draw: <>
    <circle className={a.m} cx="150" cy="150" r="112" fill="url(#ca-y)" opacity=".55" />
    <g className={a.m}>
      <rect x="70" y="214" width="160" height="26" fill={BLUE} /><rect x="82" y="188" width="140" height="26" fill={PINK} /><rect x="64" y="162" width="150" height="26" fill={GRN} />
    </g>
    <Ink d="M70 214h160v26h-160z M82 188h140v26h-140z M64 162h150v26h-150z" />
    <path d="M90 175h60M100 201h40M88 227h80" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />
    <path d="M150 160 Q120 120 72 128 L72 76 Q120 68 150 108 Q180 68 228 76 L228 128 Q180 120 150 160Z" fill={PAPER} />
    <path d="M150 160 Q120 120 72 128 L72 76 Q120 68 150 108 Q180 68 228 76 L228 128 Q180 120 150 160Z" fill="url(#ca-k)" opacity=".08" />
    <Ink d="M150 160 Q120 120 72 128 L72 76 Q120 68 150 108 Q180 68 228 76 L228 128 Q180 120 150 160Z M150 108 V160" dx={-2} dy={2} />
    <path d="M86 92 q28 -4 50 10 M86 104 q28 -4 50 10 M164 102 q22 -14 50 -10 M164 114 q22 -14 50 -10" stroke={K} strokeWidth="1.2" fill="none" opacity=".6" />
    <path className={a.sway} d="M192 80 L192 150 L200 140 L208 150 L208 82" fill={ORG} /></> },
  seoul: { bg: '#e7eef7', draw: <>
    <circle className={a.m} cx="204" cy="92" r="40" fill="url(#ca-o)" />
    <g className={a.m} fill="url(#ca-b)"><path d="M18 200V150h22v-20h18v70z M62 200V120h28v80z M96 200V140h20v-30h16v90z M138 200V160h24v40z M188 200V132h26v68z M220 200V150h30v50z M254 200V118h26v82z" /></g>
    <path d="M168 200V96h6v-24h4v-14h2v14h4v24h6v104z" fill={K} /><circle cx="176" cy="88" r="9" fill={PINK} />
    <Ink d="M18 200V150h22v-20h18v70 M62 200V120h28v80 M96 200V140h20v-30h16v90 M188 200V132h26v68 M254 200V118h26v82" dx={2} dy={-1} w={1.8} />
    <rect y="200" width="300" height="100" fill={BLUE} />
    <path d="M0 200 Q40 176 80 200 Q120 176 160 200 Q200 176 240 200 Q270 182 300 200" fill="none" stroke={PAPER} strokeWidth="4" />
    <g className={a.shimmer} stroke={YEL} strokeWidth="3" strokeLinecap="round"><path d="M180 222h48M188 238h32M194 254h20M200 270h8" /></g>
    <g stroke={PAPER} strokeWidth="2" opacity=".7"><path d="M20 232h40M90 250h36M40 274h60" /></g></> },
  snack: { bg: '#fff1c9', draw: <>
    <circle className={a.m} cx="150" cy="156" r="116" fill="url(#ca-o)" opacity=".4" />
    <g className={a.wobble}>
      <path d="M86 58 Q150 46 214 58 L222 70 Q228 150 218 236 L210 248 Q150 260 90 248 L82 236 Q72 150 78 70 Z" fill={PINK} />
      <path d="M86 58 Q150 46 214 58 L222 70 Q228 150 218 236 L210 248 Q150 260 90 248 L82 236 Q72 150 78 70 Z" fill="url(#ca-k)" opacity=".12" />
      <Ink d="M86 58 Q150 46 214 58 L222 70 Q228 150 218 236 L210 248 Q150 260 90 248 L82 236 Q72 150 78 70 Z M80 72 Q150 62 220 72 M82 234 Q150 244 218 234" />
      <rect x="100" y="92" width="100" height="52" rx="6" fill={PAPER} /><text x="150" y="128" textAnchor="middle" fontSize="30" fontWeight="900" fill={K} fontFamily="'Noto Serif KR',serif">과자</text>
      <path d="M150 154 l10 20 22 3 -16 15 4 22 -20 -11 -20 11 4 -22 -16 -15 22 -3z" fill={YEL} stroke={K} strokeWidth="1.6" />
      <text x="150" y="196" textAnchor="middle" fontSize="13" fontWeight="900" fill={K} fontFamily="ui-monospace,Menlo,monospace">50원</text>
    </g>
    <g fill={ORG} stroke={K} strokeWidth="1.4"><path d="M44 250 q10 -16 24 -4 q-6 14 -24 4z" /><path d="M238 262 q12 -14 24 0 q-10 12 -24 0z" /><path d="M250 228 q8 -12 18 -2 q-6 10 -18 2z" /></g></> },
  movies: { bg: '#20182c', dark: true, draw: <>
    <path className={`${a.m} ${a.beam}`} d="M40 114 L300 40 L300 250 Z" fill="url(#ca-y)" />
    <g transform="translate(0 44)">
    <rect x="14" y="54" width="44" height="34" rx="6" fill={PAPER} /><circle cx="58" cy="71" r="9" fill={K} stroke={PAPER} strokeWidth="2" />
    <circle cx="26" cy="44" r="14" fill="none" stroke={PAPER} strokeWidth="3" /><circle cx="52" cy="40" r="12" fill="none" stroke={PAPER} strokeWidth="3" />
    </g>
    <g transform="rotate(-12 150 220)">
      <rect x="20" y="196" width="280" height="54" fill={K} stroke={PAPER} strokeWidth="1.5" />
      <g className={a.film} fill={PAPER}>{[...Array(16)].map((_, i) => <g key={i}><rect x={i * 20 + 24} y="200" width="9" height="7" rx="1" /><rect x={i * 20 + 24} y="239" width="9" height="7" rx="1" /></g>)}</g>
      <g>{[[34, PINK], [96, BLUE], [158, ORG], [220, GRN]].map(([x, c]) => <rect key={x} x={x as number} y="211" width="54" height="24" fill={c as string} />)}</g>
    </g>
    <g transform="rotate(8 230 110)"><rect x="196" y="92" width="76" height="38" rx="4" fill={PINK} /><path d="M218 92v38" stroke={PAPER} strokeDasharray="3 3" /><text x="246" y="116" textAnchor="middle" fontSize="11" fontWeight="800" fill={PAPER} fontFamily="ui-monospace,Menlo,monospace">ADMIT</text></g></> },
  drama: { bg: '#fde3df', draw: <>
    <circle className={a.m} cx="150" cy="160" r="112" fill="url(#ca-b)" opacity=".35" />
    <path d="M112 66 L150 96 L196 48" fill="none" stroke={K} strokeWidth="3" strokeLinecap="round" />
    <rect x="54" y="96" width="192" height="146" rx="20" fill={ORG} />
    <Ink d="M54 116 a20 20 0 0 1 20 -20 h152 a20 20 0 0 1 20 20 v106 a20 20 0 0 1 -20 20 h-152 a20 20 0 0 1 -20 -20z" />
    <rect className={a.flicker} x="72" y="112" width="126" height="112" rx="16" fill={BLUE} />
    <rect x="72" y="112" width="126" height="112" rx="16" fill="url(#ca-k)" opacity=".18" />
    <circle cx="116" cy="160" r="13" fill={PAPER} /><path d="M96 206 q20 -34 40 0z" fill={PAPER} />
    <circle cx="156" cy="160" r="13" fill={PINK} /><path d="M136 206 q20 -34 40 0z" fill={PINK} />
    <path className={a.pulseHeart} d="M136 132 c-6 -10 -20 -2 -12 8 l12 12 12 -12 c8 -10 -6 -18 -12 -8z" fill={YEL} />
    <g fill={K}><circle cx="222" cy="134" r="8" /><circle cx="222" cy="162" r="8" /></g><path d="M214 190h16M214 200h16M214 210h16" stroke={K} strokeWidth="2" />
    <path d="M84 242 v12 M216 242 v12" stroke={K} strokeWidth="5" strokeLinecap="round" /></> },
  ai: { bg: '#e6ebff', draw: <>
    <circle className={a.m} cx="150" cy="150" r="118" fill="url(#ca-b)" opacity=".35" />
    {(() => {
      const N: [number, number][] = [[70, 80], [150, 60], [232, 86], [52, 160], [126, 140], [196, 150], [252, 176], [92, 228], [170, 224], [236, 244]];
      const E = [[0, 1], [1, 2], [0, 4], [1, 4], [1, 5], [2, 5], [2, 6], [3, 4], [4, 5], [5, 6], [3, 7], [4, 7], [4, 8], [5, 8], [5, 9], [6, 9], [7, 8], [8, 9]];
      return <>
        <g stroke={K} strokeWidth="1.6" filter="url(#ca-r)">{E.map(([p, q]) => <line key={`${p}-${q}`} x1={N[p][0]} y1={N[p][1]} x2={N[q][0]} y2={N[q][1]} />)}</g>
        <g className={a.signal} stroke={PINK} strokeWidth="3" strokeLinecap="round" fill="none"><path d={`M${N[0]} L${N[4]} L${N[5]} L${N[9]}`} /></g>
        {N.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 5 ? 15 : 10} fill={i === 5 ? BLUE : i % 3 ? PAPER : YEL} stroke={K} strokeWidth="1.8" />)}
        <circle className={`${a.m} ${a.pulse}`} cx={N[5][0]} cy={N[5][1]} r="15" fill="url(#ca-p)" />
      </>;
    })()}
    <g transform="translate(14 250)"><rect width="74" height="34" rx="17" fill={PAPER} stroke={K} strokeWidth="1.6" /><g fill={K}><circle className={a.dot1} cx="22" cy="17" r="4" /><circle className={a.dot2} cx="37" cy="17" r="4" /><circle className={a.dot3} cx="52" cy="17" r="4" /></g></g></> },
  holiday: { bg: '#1f2a3d', dark: true, draw: <>
    <circle className={a.glow} cx="196" cy="88" r="56" fill="url(#ca-y)" /><circle cx="196" cy="88" r="44" fill={YEL} />
    <circle cx="196" cy="88" r="44" fill="url(#ca-o)" opacity=".25" />
    <path d="M0 214 Q70 170 150 204 Q220 230 300 190 V300 H0Z" fill={GRN} />
    <path d="M0 214 Q70 170 150 204 Q220 230 300 190 V300 H0Z" fill="url(#ca-k)" opacity=".25" />
    <path d="M0 250 Q90 220 160 248 Q230 272 300 236 V300 H0Z" fill="#165c3c" />
    <g>{[[52, 186], [94, 178]].map(([x, y]) => <g key={x}><path d={`M${x - 16} ${y + 2} L${x} ${y - 14} L${x + 16} ${y + 2}Z`} fill={PINK} /><rect x={x - 12} y={y + 2} width="24" height="18" fill={PAPER} /><rect x={x - 4} y={y + 8} width="8" height="12" fill={YEL} /></g>)}</g>
    <path d="M0 272 Q90 250 160 268 Q230 286 300 258" fill="none" stroke={PAPER} strokeWidth="2.4" strokeDasharray="8 8" className={a.road} />
    <g className={a.homeward}>{[0, 1, 2].map(i => <g key={i} transform={`translate(${200 + i * 30} ${262 - i * 4})`}><rect width="20" height="9" rx="3" fill={[PINK, ORG, PAPER][i]} /><circle cx="5" cy="10" r="2.4" fill={K} /><circle cx="15" cy="10" r="2.4" fill={K} /></g>)}</g>
    <g fill={PAPER}><circle cx="40" cy="60" r="1.6" /><circle cx="90" cy="40" r="1.2" /><circle cx="120" cy="90" r="1.4" /><circle cx="270" cy="150" r="1.3" /></g></> },
};

/** 표지 한 장. label은 왼쪽 위 라벨, mark는 오른쪽 아래 상징 숫자. */
export function CurationArt({ interest, label, mark }: { interest: InterestId; label: string; mark: string }) {
  const art = ART[interest];
  return <span className={a.cover} style={{ background: art.bg, color: art.dark ? '#f3ecdf' : K }}>
    <svg viewBox="0 0 300 300" aria-hidden="true">{art.draw}</svg>
    {label && <span className={a.label}>{label}</span>}
    {mark && <span className={a.mark}>{mark}</span>}
  </span>;
}
