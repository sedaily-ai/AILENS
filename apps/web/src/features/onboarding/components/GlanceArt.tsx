'use client';

import { useId } from 'react';
import type { GlanceId } from '../lib/moments';
import { smooth, useAnimate, useRig, type SetFn } from './motion';

// 질문 2 선택지 그림 — 그 형태의 화면 하나(기사, 웹툰 폰, 음반 플레이어, 영상 화면)가 움직인다.
// 글은 기사에 형광펜이 줄을 따라가고, 그림은 웹툰 컷이 넘어가고, 소리는 음반이 돌며 이퀄라이저가 뛰고, 영상은 컷이 바뀐다.
// 면 채색만 쓴다(윤곽선·그림자 없음). 움직임 엔진은 motion.ts(useRig). 움직임 줄이기 설정이면 한 프레임(정지 그림)만 그린다.
const BLUE = '#5b8def';
const NAVY = '#0f1a2e';
const CORAL = '#ef7b63';
const GRAY = '#b4bdcc';
const LINE = '#8d97a8';

/* ───── 제목과 글: 기사 ───── */
const LINE_Y = [40, 46, 52, 58];
const LINE_W = [34, 30, 34, 20];
const textDraw = (t: number, set: SetFn) => {
  const pos = ((t % 5) / 5) * 4;
  const k = Math.min(3, Math.floor(pos));
  const frac = pos - k;
  set('hl', `translate(69 ${LINE_Y[k]}) scale(${Math.max(0.001, (frac * LINE_W[k]) / 34).toFixed(3)} 1)`);
  LINE_Y.forEach((_, i) => set(`l${i}`, String(i < k ? 1 : i === k ? 0.85 : 0.45), 'opacity'));
};
function Text() {
  const { J, O } = useRig(textDraw, useAnimate());
  return (
    <>
      <rect x={62} y={12} width={50} height={56} rx={5} fill="#ffffff" />
      <path d="M69 22 H95" stroke="#1f2a44" strokeWidth={3} strokeLinecap="round" />
      <path d="M69 28 H84" stroke="#1f2a44" strokeWidth={1.6} strokeLinecap="round" />
      <rect x={98} y={19} width={9} height={4.4} rx={2.2} fill="#ffd9c7" />
      <g {...J('hl')}>
        <rect x={0} y={-2.8} width={34} height={5.6} rx={2} fill={BLUE} opacity={0.3} />
      </g>
      {LINE_Y.map((y, i) => (
        <g key={y} {...O(`l${i}`)}>
          <path d={`M69 ${y} H${69 + LINE_W[i]}`} stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      ))}
      <path d="M69 64 H80" stroke={GRAY} strokeWidth={1.6} strokeLinecap="round" />
    </>
  );
}

/* ───── 그림과 사진: 웹툰 폰 ───── */
const P_STEP = 18;
const comicDraw = (t: number, set: SetFn) => {
  const pos = (t / 2.2) % 3;
  const k = Math.floor(pos);
  set('strip', `translate(0 ${(-P_STEP * (k + smooth((pos - k) / 0.3))).toFixed(2)})`);
};
function Panel({ y, kind }: { y: number; kind: number }) {
  return (
    <g transform={`translate(0 ${y})`}>
      {kind === 0 && (
        <>
          <rect width={23} height={16} fill="#fff1cf" />
          <circle cx={7} cy={6} r={2.6} fill="#f2d3b6" />
          <rect x={4} y={9} width={6} height={5} rx={2} fill="#6f93e8" />
          <ellipse cx={16} cy={5} rx={5.4} ry={3} fill="#fff" />
        </>
      )}
      {kind === 1 && (
        <>
          <rect width={23} height={16} fill="#c9dcff" />
          <circle cx={18} cy={4.5} r={2.2} fill="#ffe08a" />
          {[2, 7, 12, 17].map((x, i) => (
            <rect key={x} x={x} y={8 - (i % 3)} width={4} height={8 + (i % 3)} fill={i % 2 ? '#6f86b3' : '#8097c2'} />
          ))}
        </>
      )}
      {kind === 2 && (
        <>
          <rect width={23} height={16} fill="#ffe0d6" />
          {[4, 9, 14, 19].map((x, i) => (
            <rect key={x} x={x - 1.6} y={14 - [4, 7, 5, 10][i]} width={3.2} height={[4, 7, 5, 10][i]} fill={i === 3 ? CORAL : '#f6c2b3'} />
          ))}
        </>
      )}
      <rect y={13} width={23} height={3} fill="#1f2a44" />
      <path d="M2 14.5 H11" stroke="#fff" strokeWidth={1} strokeLinecap="round" />
    </g>
  );
}
function Comic() {
  const { J } = useRig(comicDraw, useAnimate());
  const clip = `${useId()}-cm`;
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <rect x={73} y={13} width={28} height={54} rx={3} />
        </clipPath>
      </defs>
      <rect x={70} y={10} width={34} height={60} rx={6} fill="#2a3350" />
      <g clipPath={`url(#${clip})`}>
        <g transform="translate(73 13) scale(1.2174)">
          <g {...J('strip')}>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <Panel key={n} y={n * P_STEP} kind={n % 3} />
            ))}
          </g>
        </g>
      </g>
    </>
  );
}

/* ───── 소리: 음반 플레이어 ───── */
const BARS = 9;
const soundDraw = (t: number, set: SetFn) => {
  for (let i = 0; i < BARS; i += 1) {
    const h = 0.25 + 0.75 * Math.abs(Math.sin(2 * Math.PI * (t * 0.85 + i * 0.37) + Math.sin(t * 1.3 + i)));
    set(`e${i}`, `translate(0 56) scale(1 ${h.toFixed(3)}) translate(0 -56)`);
  }
  set('disc', `translate(87 30) rotate(${((t * 40) % 360).toFixed(1)})`);
  set('prog', `translate(69 0) scale(${((t % 9) / 9).toFixed(3)} 1)`);
};
function Sound() {
  const { J } = useRig(soundDraw, useAnimate());
  return (
    <>
      <rect x={62} y={12} width={50} height={56} rx={5} fill="#ffffff" />
      <g {...J('disc')}>
        <circle cx={0} cy={0} r={13} fill="#dbe5fb" />
        <circle cx={0} cy={0} r={4.4} fill="#ffffff" />
        <path d="M-9 -4 A10 10 0 0 1 -2 -9" fill="none" stroke={BLUE} strokeWidth={1.6} strokeLinecap="round" />
      </g>
      {Array.from({ length: BARS }, (_, i) => (
        <g key={i} {...J(`e${i}`)}>
          <rect x={69 + i * 4.1} y={42} width={2.6} height={14} rx={1.3} fill={i % 3 === 1 ? BLUE : '#9db8f2'} />
        </g>
      ))}
      <path d="M69 62 H105" stroke="#dde3ee" strokeWidth={2} strokeLinecap="round" />
      <g {...J('prog')}>
        <rect x={0} y={60.8} width={36} height={2.4} rx={1.2} fill={BLUE} />
      </g>
    </>
  );
}

/* ───── 영상: 컷이 바뀌는 화면 ───── */
// 짙은 네이비 화면에서 컷이 넘어간다: 큰 숫자 → 막대그래프 → 도넛, 아래엔 말하는 자막.
const CUT_T = 2.4;
const videoDraw = (t: number, set: SetFn) => {
  const pos = (t / CUT_T) % 3;
  const c = Math.floor(pos);
  const f = pos - c;
  const fade = smooth(f / 0.12) * (1 - smooth((f - 0.86) / 0.14));
  [0, 1, 2].forEach((i) => set(`cut${i}`, String(i === c ? fade : 0), 'opacity'));
  set('ul', `translate(40 0) scale(${smooth(f / 0.5).toFixed(3)} 1)`);
  [0, 1, 2, 3].forEach((i) => set(`vb${i}`, `translate(0 46) scale(1 ${Math.max(0.001, smooth((f - i * 0.1) / 0.45)).toFixed(3)}) translate(0 -46)`));
  set('arc', String(100 - 72 * smooth(f / 0.7)), 'stroke-dashoffset');
  set('cap1', `translate(24 0) scale(${(0.7 + 0.3 * Math.abs(Math.sin(t * 5.1))).toFixed(3)} 1)`);
  set('cap2', `translate(24 0) scale(${(0.45 + 0.35 * Math.abs(Math.sin(t * 3.7 + 1))).toFixed(3)} 1)`);
  set('prog', `translate(18 0) scale(${((t / 7.2) % 1).toFixed(3)} 1)`);
};
function Video() {
  const { J, O, A } = useRig(videoDraw, useAnimate());
  const clip = `${useId()}-vd`;
  return (
    <>
      <rect x={62} y={12} width={50} height={56} rx={5} fill="#ffffff" />
      <defs>
        <clipPath id={clip}>
          <rect x={18} y={13} width={84} height={44} rx={3} />
        </clipPath>
      </defs>
      <g transform="translate(59.5 11.4) scale(0.5)">
        <rect x={18} y={13} width={84} height={44} rx={3} fill={NAVY} />
        <g clipPath={`url(#${clip})`}>
          <g {...O('cut0')}>
            <text x={60} y={37} textAnchor="middle" fontSize={19} fontWeight={800} fill="#ffffff" style={{ fontFamily: 'system-ui, sans-serif' }}>
              184<tspan fontSize={9} fill={BLUE}>개사</tspan>
            </text>
            <g {...J('ul')}>
              <rect x={0} y={40} width={40} height={2} rx={1} fill={BLUE} />
            </g>
          </g>
          <g {...O('cut1')}>
            <path d="M30 46 H90" stroke="#3a4a6b" strokeWidth={1} />
            {[34, 46, 58, 70].map((x, i) => (
              <g key={x} {...J(`vb${i}`)}>
                <rect x={x} y={46 - [10, 17, 13, 24][i]} width={8} height={[10, 17, 13, 24][i]} rx={1.2} fill={i === 3 ? BLUE : '#cfdcf7'} />
              </g>
            ))}
          </g>
          <g {...O('cut2')}>
            <circle cx={60} cy={30} r={11} fill="none" stroke="#2a3a5c" strokeWidth={5} />
            <circle cx={60} cy={30} r={11} fill="none" stroke={BLUE} strokeWidth={5} strokeLinecap="round" pathLength={100} strokeDasharray="100" transform="rotate(-90 60 30)" {...A('arc', 'stroke-dashoffset', 'strokeDashoffset')} />
          </g>
          <rect x={18} y={46} width={84} height={11} fill="#000000" opacity={0.45} />
          <g {...J('cap1')}>
            <rect x={0} y={48.2} width={52} height={2} rx={1} fill="#ffffff" />
          </g>
          <g {...J('cap2')}>
            <rect x={0} y={52.2} width={40} height={2} rx={1} fill="#ffffff" opacity={0.7} />
          </g>
          <g {...J('prog')}>
            <rect x={0} y={54.6} width={84} height={2.4} fill={BLUE} />
          </g>
        </g>
      </g>
      <path d="M68 52 H92" stroke="#1f2a44" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M68 58 H82" stroke={GRAY} strokeWidth={1.6} strokeLinecap="round" />
      <rect x={95} y={55} width={11} height={5} rx={2.5} fill={NAVY} opacity={0.85} />
    </>
  );
}

export function GlanceArt({ id, size = 84 }: { id: GlanceId; size?: number }) {
  return (
    <svg viewBox="58 8 58 64" width={size} height={(size * 64) / 58} fill="none" aria-hidden style={{ flexShrink: 0, display: 'block', overflow: 'hidden' }}>
      {id === 'text' && <Text />}
      {id === 'comic' && <Comic />}
      {id === 'video' && <Video />}
      {id === 'sound' && <Sound />}
    </svg>
  );
}
