'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { MOMENTS, type Moment, type MomentId } from '../lib/moments';
import type { Shares } from '../lib/distribution';

// 홈 투표 질문 1(언제) — '하루 시계'(2026-12-16). 하루 24시간을 하늘색 원에 펼치고(12시가 위, 시계 방향) 네 시간대 조각을 눌러 고른다.
// 고르면 그 시간대 사람들(장면 그림 + 100명 중 몇 명이 이때 보는지 사람 점)이 오른쪽 카드에 나타나고, 카드는 앨범을 넘기듯 위아래로 휙 바뀐다.
// 선택·계측은 MomentPicker와 같고(onPick), 바로 다음 질문으로 넘기지 않는다.
type Dist = { shares: Shares; total: number } | null;
type Props = { pickM: MomentId | null; onPick: (id: MomentId) => void; dist: Dist; /** 좁은 칸(펭귄 무대 옆)에 맞춰 시계를 줄이고 설명 카드를 오른쪽에 둔다. */ compact?: boolean };

// 시간대별 표시 정보. span은 시계에서 조각이 차지하는 시각 범위(누르기 쉽게 실제 시간보다 넓게 잡았다), time은 글자로 보이는 시간.
const DAY: Record<MomentId, { time: string; span: [number, number] }> = {
  walk: { time: '06–09시', span: [6, 9.8] },
  lunch: { time: '12–14시', span: [11.4, 14.6] },
  'commute-home': { time: '18–20시', span: [17.4, 20.6] },
  bed: { time: '22–24시', span: [21.4, 24.6] },
};

const INK = '#12233a';
const f = (n: number) => Math.round(n * 10) / 10;
const hourDeg = (h: number) => (h - 12) * 15; // 12시가 위, 시계 방향
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const;
};
function sector(r0: number, r1: number, d0: number, d1: number) {
  const [x0, y0] = polar(160, 160, r1, d0), [x1, y1] = polar(160, 160, r1, d1), [x2, y2] = polar(160, 160, r0, d1), [x3, y3] = polar(160, 160, r0, d0);
  return `M${f(x0)} ${f(y0)}A${r1} ${r1} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r0} ${r0} 0 0 0 ${f(x3)} ${f(y3)}Z`;
}
const keyPick = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
};

// 사람 점 20개 = 100명 중 몇 명이 이 시간에 보는지. 켜진 점은 선택 포인트색.
export function PeopleDots({ pct }: { pct?: number }) {
  const lit = pct === undefined ? 0 : Math.max(pct > 0 ? 1 : 0, Math.round(pct / 5));
  return (
    <>
    <style>{CSS}</style>
    <div className="mv-dots" aria-hidden>
      {Array.from({ length: 20 }, (_, i) => (
        <svg key={i} viewBox="0 0 16 24" width="15" height="22" className={i < lit ? 'on' : ''} style={{ animationDelay: `${i * 0.03}s` }}>
          <circle cx="8" cy="6" r="4" />
          <path d="M1.5 23v-6a6.5 6.5 0 0 1 13 0v6z" />
        </svg>
      ))}
    </div>
    </>
  );
}

// 고른 시간대의 사람들 — 장면 그림, 설명, 사람 점. plain = 나가는 쪽 사본(점이 다시 튀지 않게 한다).
function Detail({ m, dist, plain }: { m: Moment; dist: Dist; plain?: boolean }) {
  const pct = dist?.shares.situation[m.id];
  return (
    <div className={`mv-detail${plain ? ' mv-static' : ''}`}>
      <div className="mv-txt">
        <span className="mv-time">{DAY[m.id].time}</span>
        <p className="mv-t">{m.tag.replace(/^#/, '')}</p>
        <p className="mv-s">{m.scene}</p>
        <PeopleDots pct={pct} />
        <p className="mv-cap">{pct === undefined ? '응답 모으는 중' : <><b>{pct}%</b> · {dist?.total}명 중 이 시간에 뉴스를 봐요</>}</p>
      </div>
    </div>
  );
}

// 설명 카드가 위아래로 휙 넘어간다 — 앨범을 넘기듯, 더 늦은 시간대를 고르면 위로(새 카드가 아래에서 올라옴), 더 이른 시간대면 아래로.
// 나가는 카드는 잠깐 겹쳐 두었다가 지운다. 렌더 중 상태 조정(React가 허용하는 '이전 값과 비교' 방식)이라 효과 안에서 상태를 바꾸지 않는다.
function Reel({ pickM, dist, empty }: { pickM: MomentId | null; dist: Dist; empty: string }) {
  const [cur, setCur] = useState<MomentId | null>(pickM);
  const [out, setOut] = useState<MomentId | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  if (pickM !== cur) {
    const a = cur ? MOMENTS.findIndex((x) => x.id === cur) : -1;
    const b = pickM ? MOMENTS.findIndex((x) => x.id === pickM) : -1;
    setDir(b >= a ? 1 : -1);
    setOut(cur);
    setCur(pickM);
  }
  useEffect(() => {
    if (!out) return;
    const t = setTimeout(() => setOut(null), 560);
    return () => clearTimeout(t);
  }, [out]);
  const now = MOMENTS.find((x) => x.id === cur);
  const was = MOMENTS.find((x) => x.id === out);
  return (
    <div className="mv-reel" data-dir={dir}>
      {was && <div className="mv-reel-out" key={`o-${was.id}`}><Detail m={was} dist={dist} plain /></div>}
      {now ? <div className="mv-reel-in" key={`i-${now.id}`}><Detail m={now} dist={dist} /></div> : <p className="mv-empty">{empty}</p>}
    </div>
  );
}

// 하늘색 원: 12시 정오(하늘색) → 노을 → 밤(남색) → 새벽 → 아침. 색을 흐려 부챗살 줄무늬를 없앤다.
const PIE = 'conic-gradient(#a9d4ff 0deg, #c9e4ff 40deg, #ffe3c4 70deg, #ffb7a0 95deg, #6f86c0 118deg, #2a3a70 140deg, #131e48 180deg, #1e2d5c 225deg, #8fa8d8 252deg, #ffd0b0 275deg, #ffe8cf 300deg, #cfe6ff 330deg, #a9d4ff 360deg)';

export function MomentClock({ pickM, onPick, dist, compact }: Props) {
  const [hoverM, setHoverM] = useState<MomentId | null>(null);
  const m = MOMENTS.find((x) => x.id === pickM);
  const hov = MOMENTS.find((x) => x.id === hoverM);
  const hovPct = hov ? dist?.shares.situation[hov.id] : undefined;
  // 고르기 전에는 안내 문구가 비어 보이지 않게, 조각 위에 마우스를 올리면 그 시간대에 뉴스를 보는 사람 비율을 미리 보여 준다.
  const emptyText = hov && hovPct !== undefined ? `${hov.short} ${DAY[hov.id].time} · ${dist?.total}명 중 ${hovPct}%가 이 시간에 뉴스를 봐요` : '← 하루 시계에서 뉴스를 보는 시간대를 눌러 보세요';
  const sel = m ? hourDeg((DAY[m.id].span[0] + DAY[m.id].span[1]) / 2) : 0;
  const night = m?.id === 'bed';
  return (
    <div className={`mv mv-clockwrap${compact ? ' mv-compact' : ''}`}>
      <style>{CSS}</style>
      <div className="mf-clock">
        <div className="mf-pie"><i style={{ background: PIE }} /></div>
        <svg viewBox="0 0 320 320" className="mv-svg" role="group" aria-label="하루 시계">
          {MOMENTS.map((x) => {
            const [a, b] = DAY[x.id].span, d0 = hourDeg(a), d1 = hourDeg(b), mid = (d0 + d1) / 2, on = pickM === x.id;
            const [tx, ty] = polar(160, 160, 115, mid), [ox, oy] = polar(0, 0, on ? 6 : 0, mid);
            return (
              <g key={x.id} className={`mf-wedge${on ? ' on' : ''}${x.id === 'bed' ? ' dark' : ''}`} role="button" tabIndex={0} aria-pressed={on} aria-label={`${x.short} ${DAY[x.id].time}`}
                 onClick={() => onPick(x.id)} onKeyDown={keyPick(() => onPick(x.id))} onMouseEnter={() => setHoverM(x.id)} onMouseLeave={() => setHoverM(null)} onFocus={() => setHoverM(x.id)} onBlur={() => setHoverM(null)} style={{ transform: `translate(${f(ox)}px, ${f(oy)}px)` }}>
                <path d={sector(92, 137, d0, d1)} />
                <text x={f(tx)} y={f(ty) - 3} textAnchor="middle" className="mf-wt">{x.short}</text>
                <text x={f(tx)} y={f(ty) + 11} textAnchor="middle" className="mf-wh">{DAY[x.id].time}</text>
              </g>
            );
          })}
          {/* 해·달 표시 — 조각 위에 그려 가려지지 않게 하고, 고른 조각 쪽으로 돈다. */}
          <g className="mf-orb" style={{ transform: `rotate(${sel}deg)` }}>
            <circle cx="160" cy="14" r="11" fill={night ? '#fff4cc' : '#ffd36b'} opacity=".4" />
            <circle cx="160" cy="14" r="5.5" fill={night ? '#fff4cc' : '#ffd36b'} />
          </g>
        </svg>
        <div className="mf-hub"><span>{m ? m.short : '하루 중'}</span><b>{m ? DAY[m.id].time : '언제?'}</b></div>
      </div>
      <div className="mv-side"><Reel pickM={pickM} dist={dist} empty={emptyText} /></div>
    </div>
  );
}

const CSS = `
  .mv { text-align: left; }
  .mv-empty { margin: 14px 0 0; padding: 22px 12px; text-align: center; font-size: 14px; font-weight: 500; color: #2f3e55; border: 1px dashed rgba(47,62,85,.45); background: rgba(255,255,255,.35); border-radius: 12px; word-break: keep-all; }

  .mv-detail { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; align-items: center; margin-top: 12px; padding: 14px 18px; border-radius: 18px; background: rgba(255,255,255,.86); }
  /* 펭귄 무대 옆 좁은 칸 — 시계를 줄여 왼쪽에, 설명 카드를 오른쪽에 둔다. */
  .mv-clockwrap.mv-compact { grid-template-columns: minmax(0, 260px) minmax(0, 1fr); gap: 8px 16px; }
  .mv-compact .mf-clock { max-width: 260px; }
  .mv-compact .mf-wt { font-size: 17px; } .mv-compact .mf-wh { font-size: 12.5px; }
  .mv-compact .mf-hub span { font-size: 13px; } .mv-compact .mf-hub b { font-size: 18px; }
  .mv-compact .mv-dots { max-width: 100%; } .mv-compact .mv-dots svg { width: 12px; height: 18px; }
  .mv-time { font-size: 11px; font-weight: 700; letter-spacing: .1em; color: var(--sky-accent); }
  .mv-t { margin: 3px 0 0; font-family: 'Noto Serif KR', serif; font-size: 19px; font-weight: 800; letter-spacing: -.02em; color: var(--sky-ink, #111); word-break: keep-all; }
  .mv-s { margin: 4px 0 0; font-size: 13px; color: #555; word-break: keep-all; }
  .mv-dots { display: flex; flex-wrap: wrap; gap: 3px 4px; margin-top: 12px; max-width: 360px; }
  .mv-dots svg { fill: #d5dbe6; }
  .mv-dots svg.on { fill: var(--sky-accent); animation: mv-pop .45s cubic-bezier(.3,1.8,.5,1) both; }
  .mv-cap { margin: 8px 0 0; font-size: 12.5px; color: #6b7280; }
  .mv-cap b { font-family: 'Noto Serif KR', serif; font-size: 17px; color: var(--sky-accent); margin-right: 2px; }
  @keyframes mv-pop { 0% { transform: scale(.3); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }

  .mv-clockwrap { display: grid; grid-template-columns: minmax(0, 330px) minmax(0, 1fr); gap: 8px 24px; align-items: center; }
  .mv-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  /* 윤곽선 없이 면으로만. 조각의 같은 색 stroke는 모서리를 둥글리는 용도이고 path 하나의 opacity라 겹쳐 짙어지지 않는다. */
  .mf-clock { position: relative; width: 100%; max-width: 330px; aspect-ratio: 1; margin: 0 auto; }
  .mf-pie { position: absolute; inset: 3.4%; border-radius: 50%; overflow: hidden; box-shadow: 0 22px 40px -22px var(--sky-shadow), 0 2px 8px rgba(0,0,0,.06); }
  .mf-pie i { position: absolute; inset: -12%; filter: blur(18px); }
  .mf-orb { transform-origin: 160px 160px; transition: transform 1s cubic-bezier(.3,1.25,.4,1); pointer-events: none; }
  .mf-wedge { cursor: pointer; outline: none; transition: transform .35s cubic-bezier(.3,1.6,.5,1); }
  .mf-wedge path { fill: #fff; stroke: #fff; stroke-width: 7; stroke-linejoin: round; opacity: .34; transition: opacity .25s ease; }
  .mf-wedge:hover path, .mf-wedge:focus-visible path { opacity: .56; }
  .mf-wedge.dark path { fill: #0b1538; stroke: #0b1538; opacity: .5; }
  .mf-wedge.dark:hover path, .mf-wedge.dark:focus-visible path { opacity: .66; }
  .mf-wedge.on path { fill: #fff; stroke: #fff; opacity: .96; filter: drop-shadow(0 8px 10px rgba(10,20,50,.28)); }
  .mf-wt { font-size: 13.5px; font-weight: 800; fill: ${INK}; pointer-events: none; }
  .mf-wh { font-size: 10px; font-weight: 700; fill: #3a4a63; pointer-events: none; }
  .mf-wedge.dark:not(.on) .mf-wt { fill: #fff; } .mf-wedge.dark:not(.on) .mf-wh { fill: #d5def5; }
  .mf-hub { position: absolute; left: 50%; top: 50%; width: 30%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fbfaf6; box-shadow: 0 10px 24px -10px rgba(10,20,50,.4), inset 0 1px 0 #fff; pointer-events: none; }
  .mf-hub span { font-size: 11px; color: #6b7280; } .mf-hub b { font-family: 'Noto Serif KR', serif; font-size: 15px; color: var(--sky-ink, #111); }

  /* 앨범 넘기기 — 설명 카드가 위아래로 휙 넘어간다. data-dir 1 = 더 늦은 시간대(새 카드가 아래에서 올라옴), -1 = 더 이른 시간대(위에서 내려옴). */
  .mv-reel { position: relative; overflow: hidden; padding: 2px 2px 14px; margin: -2px -2px -14px; }
  .mv-reel .mv-detail { margin-top: 0; }
  .mv-reel-out { position: absolute; left: 2px; right: 2px; top: 2px; pointer-events: none; }
  .mv-static .mv-dots svg.on { animation: none; }
  .mv-reel[data-dir='1'] .mv-reel-in { animation: mv-reel-in-up .52s cubic-bezier(.2,.9,.25,1) both; }
  .mv-reel[data-dir='-1'] .mv-reel-in { animation: mv-reel-in-down .52s cubic-bezier(.2,.9,.25,1) both; }
  .mv-reel[data-dir='1'] .mv-reel-out { animation: mv-reel-out-up .42s cubic-bezier(.5,0,.8,.4) both; }
  .mv-reel[data-dir='-1'] .mv-reel-out { animation: mv-reel-out-down .42s cubic-bezier(.5,0,.8,.4) both; }
  @keyframes mv-reel-in-up { from { opacity: 0; transform: translateY(64px); filter: blur(8px); } to { opacity: 1; transform: none; filter: blur(0); } }
  @keyframes mv-reel-in-down { from { opacity: 0; transform: translateY(-64px); filter: blur(8px); } to { opacity: 1; transform: none; filter: blur(0); } }
  @keyframes mv-reel-out-up { from { opacity: 1; transform: none; filter: blur(0); } to { opacity: 0; transform: translateY(-64px); filter: blur(8px); } }
  @keyframes mv-reel-out-down { from { opacity: 1; transform: none; filter: blur(0); } to { opacity: 0; transform: translateY(64px); filter: blur(8px); } }
  .mv-side .mv-detail { grid-template-columns: minmax(0, 1fr); }

  @media (max-width: 640px) {
    .mv-clockwrap, .mv-clockwrap.mv-compact { grid-template-columns: minmax(0, 1fr); }
    .mv-detail { grid-template-columns: minmax(0, 1fr); }
  }
  @media (prefers-reduced-motion: reduce) { .mv-dots svg.on, .mv-reel-in, .mv-reel-out { animation: none !important; } .mf-orb, .mf-wedge { transition: none; } }
`;
