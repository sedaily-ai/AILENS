import { useId } from 'react';
import type { GlanceId } from '../lib/moments';

// 투표 2단계 사물 그림(2026-12-21) — 화면 아이콘(GlanceArt) 대신 손에 잡히는 물건으로 그린 정물.
// 접힌 신문, 펼친 만화책, 헤드폰, 가로로 눕힌 폰. 면 채색 위주. 그라데이션은 거의 단색으로 줄이고 반사광은 뺐다(AI 느낌 줄이기, 2026-12-21). 바닥 그림자만 옅게.
// 움직임은 넣지 않는다(카드 쪽 CSS가 호버·선택 때만 움직인다).
export function GlanceObject({ id, size = 96 }: { id: GlanceId; size?: number }) {
  const u = useId().replace(/:/g, '');
  const g = (n: string) => `${n}-${u}`;
  return (
    <svg viewBox="0 0 120 100" width={size} height={(size * 100) / 120} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={g('paper')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fffbf2" /><stop offset="1" stopColor="#f6efe0" /></linearGradient>
        <linearGradient id={g('paper2')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ebe1cc" /><stop offset="1" stopColor="#ebe1cc" /></linearGradient>
        <linearGradient id={g('coral')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2735a" /><stop offset="1" stopColor="#e86650" /></linearGradient>
        <linearGradient id={g('band')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2f40" /><stop offset="1" stopColor="#2a2f40" /></linearGradient>
        <linearGradient id={g('cush')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f3446" /><stop offset="1" stopColor="#2f3446" /></linearGradient>
        <linearGradient id={g('phone')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#252a3a" /><stop offset="1" stopColor="#252a3a" /></linearGradient>
        <linearGradient id={g('screen')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6cc3c4" /><stop offset="1" stopColor="#5fb3bd" /></linearGradient>
        <linearGradient id={g('cover')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6bd3e" /><stop offset="1" stopColor="#f2b236" /></linearGradient>
        <radialGradient id={g('shadow')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#0a1020" stopOpacity=".18" /><stop offset="1" stopColor="#0a1020" stopOpacity="0" /></radialGradient>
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

/** 웹툰 — 세로로 긴 폰 화면에 컷이 위아래로 이어진다(세로 스크롤 연출). 놀란 얼굴 컷 + 말풍선,
 *  집중선·망점(스크린톤) 위 효과음 "두둥", 다음 컷이 아래로 잘려 보인다. 화면 밖으로 말풍선 하나가 튀어나온다. */
function Comic({ g }: G) {
  const INK = '#1d1b22';
  const clip = g('toonclip');
  const tone = g('tone');
  return (
    <g>
      <defs>
        <clipPath id={clip}><rect x="39" y="7" width="42" height="84" rx="3" /></clipPath>
        <pattern id={tone} width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".7" fill="#9aa3b5" /></pattern>
      </defs>
      {/* 폰 */}
      <rect x="35" y="1" width="50" height="96" rx="8" fill="#252a3a" />
      <rect x="39" y="7" width="42" height="84" rx="3" fill="#eef0f4" />
      <g clipPath={`url(#${clip})`}>
        {/* 컷 1: 놀란 얼굴 */}
        <rect x="39" y="7" width="42" height="31" fill="#ffe3b8" />
        <path d="M44.5 38 Q44 22 53 21.5 Q62 22 61.5 38 Z" fill="#ffe2cc" stroke={INK} strokeWidth="1.1" />
        <path d="M43.6 28 Q43.6 18.5 53 18 Q62.4 18.5 62.4 28 Q60 23.4 56 24.6 Q53 22.4 50 24.6 Q46 23.4 43.6 28 Z" fill={INK} />
        <ellipse cx="47.4" cy="34" rx="1.6" ry=".9" fill="#f5a3a3" opacity=".8" /><ellipse cx="58.6" cy="34" rx="1.6" ry=".9" fill="#f5a3a3" opacity=".8" />
        <ellipse cx="49.5" cy="31" rx="1.7" ry="2.4" fill={INK} /><ellipse cx="56.5" cy="31" rx="1.7" ry="2.4" fill={INK} />
        <circle cx="50" cy="30.2" r=".6" fill="#fff" /><circle cx="57" cy="30.2" r=".6" fill="#fff" />
        <ellipse cx="53" cy="35.6" rx="1.3" ry="1" fill={INK} />
        <path d="M64 24 Q66.5 27.5 64 29.5 Q61.5 27.5 64 24 Z" fill="#7cc4f2" />
        <ellipse cx="72" cy="15" rx="7.5" ry="5" fill="#fff" stroke={INK} strokeWidth="1" />
        <path d="M68 19 L66 22.5 L70.5 19.6 Z" fill="#fff" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
        <text x="72" y="17" textAnchor="middle" fontSize="5.6" fontWeight="900" fill={INK}>헉!</text>
        {/* 컷 2: 집중선 + 망점 + 효과음 */}
        <rect x="39" y="41" width="42" height="27" fill="#fff" />
        <rect x="39" y="41" width="42" height="27" fill={`url(#${tone})`} opacity=".55" />
        <g stroke={INK} strokeWidth=".5" opacity=".55">
          {[0, 25, 50, 75, 105, 130, 155, 180, 205, 230, 255, 285, 310, 335].map((d) => {
            const r = (d * Math.PI) / 180;
            return <line key={d} x1={60 + Math.cos(r) * 9} y1={54.5 + Math.sin(r) * 6} x2={60 + Math.cos(r) * 30} y2={54.5 + Math.sin(r) * 20} />;
          })}
        </g>
        <text x="60" y="58.5" textAnchor="middle" fontSize="11" fontWeight="900" fill="#e0503a" stroke="#fff" strokeWidth="2.2" paintOrder="stroke" transform="rotate(-8 60 55)" letterSpacing="-.5">두둥</text>
        {/* 컷 3: 다음 컷이 잘려 보인다 */}
        <rect x="39" y="71" width="42" height="24" fill="#cfe2f7" />
        <path d="M39 86 Q50 80 60 84 Q70 79 81 83 L81 95 L39 95 Z" fill="#9dbbe0" />
        <circle cx="70" cy="78" r="3.4" fill="#fff6d8" />
      </g>
      {/* 컷 사이 여백선 */}
      <rect x="39" y="38" width="42" height="3" fill="#252a3a" opacity=".12" />
      <rect x="39" y="68" width="42" height="3" fill="#252a3a" opacity=".12" />
      {/* 스크롤 막대 */}
      <rect x="82.2" y="12" width="1.4" height="22" rx=".7" fill="#fff" opacity=".55" />
      {/* 화면 밖으로 튀어나온 말풍선 */}
      <g transform="translate(8 36) rotate(-10)">
        <path d="M2 9 Q2 0 13 0 Q24 0 24 9 Q24 18 13 18 L11 18 L16 25 L7 17.5 Q2 15.5 2 9 Z" fill="#fff" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <text x="13" y="12.4" textAnchor="middle" fontSize="9" fontWeight="900" fill={INK}>!?</text>
      </g>
    </g>
  );
}

/** 헤드폰 — 머리띠와 이어컵, 쿠션의 음영과 금속 하이라이트, 작은 음파. */
function Headphones({ g }: G) {
  return (
    <g>
      <path d="M26 60 Q26 16 60 16 Q94 16 94 60" fill="none" stroke={url(g, 'band')} strokeWidth="8" strokeLinecap="round" />
      <rect x="20" y="50" width="6" height="12" rx="2" fill="#c7ccd8" /><rect x="94" y="50" width="6" height="12" rx="2" fill="#c7ccd8" />
      {/* 왼쪽 이어컵 */}
      <rect x="12" y="56" width="24" height="30" rx="11" fill={url(g, 'coral')} />
      <rect x="30" y="59" width="9" height="24" rx="4.5" fill={url(g, 'cush')} />
      {/* 오른쪽 이어컵 */}
      <rect x="84" y="56" width="24" height="30" rx="11" fill={url(g, 'coral')} />
      <rect x="81" y="59" width="9" height="24" rx="4.5" fill={url(g, 'cush')} />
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
      <rect x="18" y="28" width="84" height="46" rx="5" fill={url(g, 'screen')} />
      {/* 화면 속 장면: 언덕과 해 */}
      <circle cx="84" cy="40" r="5" fill="#ffe08a" opacity=".9" />
      <path d="M18 64 Q36 52 52 60 Q70 50 102 60 L102 69 Q102 74 97 74 L23 74 Q18 74 18 69 Z" fill="#3f8f99" />
      {/* 재생 버튼 */}
      <circle cx="60" cy="50" r="10" fill="#fff" opacity=".95" />
      <path d="M57 44.5 L66 50 L57 55.5 Z" fill="#e2563f" />
      {/* 진행 막대 */}
      <rect x="24" y="68" width="72" height="2.4" rx="1.2" fill="#fff" opacity=".35" />
      <rect x="24" y="68" width="30" height="2.4" rx="1.2" fill="#e2563f" />
      <circle cx="54" cy="69.2" r="2.4" fill="#fff" />
      <rect x="104" y="46" width="2" height="10" rx="1" fill="#555c74" />
    </g>
  );
}
