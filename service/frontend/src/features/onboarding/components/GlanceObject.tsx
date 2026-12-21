import { useId } from 'react';
import type { GlanceId } from '../lib/moments';

// 투표 2단계 사물 그림(2026-12-21) — 화면 아이콘(GlanceArt) 대신 손에 잡히는 물건으로 그린 정물.
// 접힌 신문, 펼친 만화책, 헤드폰, 가로로 눕힌 폰. 면 채색 + 부드러운 음영(그라데이션)과 하이라이트, 바닥 그림자로 입체감을 준다.
// 움직임은 넣지 않는다(카드 쪽 CSS가 호버·선택 때만 움직인다).
export function GlanceObject({ id, size = 96 }: { id: GlanceId; size?: number }) {
  const u = useId().replace(/:/g, '');
  const g = (n: string) => `${n}-${u}`;
  return (
    <svg viewBox="0 0 120 100" width={size} height={(size * 100) / 120} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={g('paper')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffdf7" /><stop offset="1" stopColor="#efe6d3" /></linearGradient>
        <linearGradient id={g('paper2')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#e6dbc4" /><stop offset="1" stopColor="#f6efe0" /></linearGradient>
        <linearGradient id={g('coral')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9a82" /><stop offset="1" stopColor="#e2563f" /></linearGradient>
        <linearGradient id={g('band')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4157" /><stop offset="1" stopColor="#1c2030" /></linearGradient>
        <linearGradient id={g('cush')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a5068" /><stop offset="1" stopColor="#23273a" /></linearGradient>
        <linearGradient id={g('phone')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3b4157" /><stop offset="1" stopColor="#141826" /></linearGradient>
        <linearGradient id={g('screen')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7fd6cf" /><stop offset=".55" stopColor="#3f8fb5" /><stop offset="1" stopColor="#2b4a86" /></linearGradient>
        <linearGradient id={g('cover')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd34f" /><stop offset="1" stopColor="#f2a72c" /></linearGradient>
        <radialGradient id={g('shadow')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#0a1020" stopOpacity=".32" /><stop offset="1" stopColor="#0a1020" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="91" rx="44" ry="6" fill={`url(#${g('shadow')})`} />
      {id === 'text' && <Newspaper g={g} />}
      {id === 'comic' && <Comic g={g} />}
      {id === 'sound' && <Headphones g={g} />}
      {id === 'video' && <Phone g={g} />}
    </svg>
  );
}

type G = { g: (n: string) => string };
const url = (g: G['g'], n: string) => `url(#${g(n)})`;

/** 접힌 신문 — 뒤 장이 살짝 비껴 보이고, 1면에 제호·큰 제목·사진·단 나눔이 있다. */
function Newspaper({ g }: G) {
  return (
    <g transform="rotate(-6 60 50)">
      <path d="M26 18 L96 14 L99 84 L29 88 Z" fill={url(g, 'paper2')} />
      <path d="M20 14 L92 12 L94 82 L22 86 Z" fill={url(g, 'paper')} />
      <path d="M20 14 L92 12 L92.3 17 L20.2 19 Z" fill="#fff" opacity=".7" />
      {/* 제호 */}
      <rect x="27" y="19" width="58" height="9" rx="1" fill="#17263a" />
      <rect x="31" y="22" width="22" height="3" rx="1" fill="#fffdf7" />
      <rect x="70" y="22.5" width="11" height="2" rx="1" fill="#e2563f" />
      {/* 큰 제목 */}
      <rect x="27" y="32" width="52" height="4.5" rx="1.2" fill="#17263a" />
      <rect x="27" y="39" width="38" height="4.5" rx="1.2" fill="#17263a" />
      {/* 사진 */}
      <rect x="27" y="48" width="30" height="22" rx="1.5" fill="#9bb7cf" />
      <path d="M27 66 L37 56 L44 62 L50 55 L57 63 L57 70 L27 70 Z" fill="#5d7f9e" />
      <circle cx="51" cy="53" r="2.6" fill="#ffe08a" />
      {/* 단 */}
      {[48, 52, 56, 60, 64, 68].map((y) => <rect key={y} x="61" y={y} width={y % 8 ? 23 : 19} height="1.8" rx=".9" fill="#8d97a8" />)}
      {[74, 78].map((y) => <rect key={y} x="27" y={y} width={y === 78 ? 40 : 57} height="1.8" rx=".9" fill="#8d97a8" />)}
      {/* 접힌 자국 */}
      <path d="M21 50 L93 47" stroke="#cdbf9f" strokeWidth=".8" opacity=".9" />
      <path d="M21 51 L93 48" stroke="#fff" strokeWidth=".6" opacity=".7" />
    </g>
  );
}

/** 펼친 만화책 — 두 쪽에 컷 나눔, 말풍선이 책 밖으로 튀어나온다. */
function Comic({ g }: G) {
  return (
    <g>
      <path d="M14 26 Q36 20 60 27 Q84 20 106 26 L106 82 Q84 76 60 83 Q36 76 14 82 Z" fill={url(g, 'cover')} />
      <path d="M18 24 Q38 18 59 25 L59 79 Q38 73 18 78 Z" fill={url(g, 'paper')} />
      <path d="M61 25 Q82 18 102 24 L102 78 Q82 73 61 79 Z" fill={url(g, 'paper')} />
      <path d="M59 25 L61 25 L61 79 L59 79 Z" fill="#d9ccb0" />
      {/* 왼쪽 컷 */}
      <rect x="22" y="28" width="16" height="20" rx="1.5" fill="#ffd6df" stroke="#17263a" strokeWidth="1.1" />
      <rect x="40" y="29" width="16" height="20" rx="1.5" fill="#cfe6ff" stroke="#17263a" strokeWidth="1.1" />
      <rect x="22" y="51" width="34" height="22" rx="1.5" fill="#fff4d6" stroke="#17263a" strokeWidth="1.1" />
      <circle cx="30" cy="39" r="4" fill="#17263a" /><circle cx="48" cy="41" r="3.2" fill="#e2563f" />
      <path d="M26 68 L34 58 L40 64 L46 57 L53 68 Z" fill="#f2a72c" />
      {/* 오른쪽 컷 */}
      <rect x="64" y="28" width="34" height="18" rx="1.5" fill="#e8f4ec" stroke="#17263a" strokeWidth="1.1" />
      <rect x="64" y="49" width="15" height="24" rx="1.5" fill="#ffe7c2" stroke="#17263a" strokeWidth="1.1" />
      <rect x="81" y="49" width="17" height="24" rx="1.5" fill="#ffd6df" stroke="#17263a" strokeWidth="1.1" />
      {[60, 64, 68].map((y) => <rect key={y} x="84" y={y} width="11" height="1.6" rx=".8" fill="#17263a" opacity=".5" />)}
      {/* 튀어나온 말풍선 */}
      <g transform="translate(78 4) rotate(8)">
        <path d="M2 10 Q2 0 16 0 Q30 0 30 10 Q30 20 16 20 L10 20 L4 27 L6 19 Q2 17 2 10 Z" fill="#fff" stroke="#17263a" strokeWidth="1.4" strokeLinejoin="round" />
        <rect x="14.5" y="4" width="3" height="8.5" rx="1.5" fill="#e2563f" /><circle cx="16" cy="15.5" r="1.7" fill="#e2563f" />
      </g>
    </g>
  );
}

/** 헤드폰 — 머리띠와 이어컵, 쿠션의 음영과 금속 하이라이트, 작은 음파. */
function Headphones({ g }: G) {
  return (
    <g>
      <path d="M26 60 Q26 16 60 16 Q94 16 94 60" fill="none" stroke={url(g, 'band')} strokeWidth="8" strokeLinecap="round" />
      <path d="M31 52 Q33 22 60 21 Q87 22 89 52" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".28" />
      <rect x="20" y="50" width="6" height="12" rx="2" fill="#c7ccd8" /><rect x="94" y="50" width="6" height="12" rx="2" fill="#c7ccd8" />
      {/* 왼쪽 이어컵 */}
      <rect x="12" y="56" width="24" height="30" rx="11" fill={url(g, 'coral')} />
      <rect x="30" y="59" width="9" height="24" rx="4.5" fill={url(g, 'cush')} />
      <path d="M16 62 Q16 58 21 58" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      {/* 오른쪽 이어컵 */}
      <rect x="84" y="56" width="24" height="30" rx="11" fill={url(g, 'coral')} />
      <rect x="81" y="59" width="9" height="24" rx="4.5" fill={url(g, 'cush')} />
      <path d="M88 62 Q88 58 93 58" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      {/* 음파 */}
      <g fill="none" stroke="#ffd38a" strokeWidth="2" strokeLinecap="round">
        <path d="M52 52 Q48 60 52 68" opacity=".9" /><path d="M46 48 Q40 60 46 72" opacity=".55" />
        <path d="M68 52 Q72 60 68 68" opacity=".9" /><path d="M74 48 Q80 60 74 72" opacity=".55" />
      </g>
      <circle cx="60" cy="60" r="3" fill="#ffd38a" />
    </g>
  );
}

/** 가로로 눕힌 폰 — 영상 화면, 재생 버튼, 진행 막대, 유리 반사. */
function Phone({ g }: G) {
  return (
    <g transform="rotate(-4 60 52)">
      <rect x="10" y="22" width="100" height="58" rx="11" fill={url(g, 'phone')} />
      <rect x="11.5" y="23.5" width="97" height="55" rx="9.5" fill="none" stroke="#fff" strokeOpacity=".12" />
      <rect x="18" y="28" width="84" height="46" rx="5" fill={url(g, 'screen')} />
      {/* 화면 속 장면: 언덕과 해 */}
      <circle cx="84" cy="40" r="5" fill="#ffe08a" opacity=".9" />
      <path d="M18 64 Q36 52 52 60 Q70 50 102 60 L102 69 Q102 74 97 74 L23 74 Q18 74 18 69 Z" fill="#244a7a" opacity=".75" />
      {/* 재생 버튼 */}
      <circle cx="60" cy="50" r="10" fill="#fff" opacity=".95" />
      <path d="M57 44.5 L66 50 L57 55.5 Z" fill="#e2563f" />
      {/* 진행 막대 */}
      <rect x="24" y="68" width="72" height="2.4" rx="1.2" fill="#fff" opacity=".35" />
      <rect x="24" y="68" width="30" height="2.4" rx="1.2" fill="#e2563f" />
      <circle cx="54" cy="69.2" r="2.4" fill="#fff" />
      {/* 유리 반사 */}
      <path d="M18 28 L50 28 L30 74 L18 74 Z" fill="#fff" opacity=".08" />
      <rect x="104" y="46" width="2" height="10" rx="1" fill="#555c74" />
    </g>
  );
}
