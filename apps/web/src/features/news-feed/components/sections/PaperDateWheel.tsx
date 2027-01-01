'use client';

// 지면 타임머신 상자의 날짜 다이얼 — 연·월·일 세 칸을 위아래로 굴려(휠·끌기·방향키) 맞춘다.
// 옛 생일 타임머신(/birthday-market)의 BirthdayDateDial을 2026-12-21 지면 톤(명조 숫자, 가는 괘선, 종이색)으로 옮겨 왔다.
// 스크롤 스냅으로 한 칸씩 멈추고, 가운데 칸이 고른 값이다. 위아래 흐림은 종이 질감이 비치도록 덧칠 대신 마스크로 한다.
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { DateReel, REEL_SPINS, useReel, type ReelSpin } from './DateReel';

const ROW = 34;
const PAD = ROW; // 선택한 날짜 바로 위아래 값까지 세 칸을 보여 준다.

export type WheelColors = { bg: string; ink: string; inkSoft: string; meta: string; hair: string };

function Wheel({ label, unit, min, max, value, onChange, spin, onSpun }: {
  label: string; unit: string; min: number; max: number; value: number; onChange: (v: number) => void; spin?: ReelSpin; onSpun?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null);
  const ignoreClick = useRef(false);

  // 바깥에서 값이 바뀌었을 때(10·20·30년 전 눌림, 범위가 줄어 값이 당겨짐)만 위치를 맞춘다. 손으로 굴리는 중엔 관성을 그대로 둔다.
  useEffect(() => {
    const el = ref.current;
    if (el && Math.round(el.scrollTop / ROW) !== value - min) el.scrollTop = (value - min) * ROW;
    el?.setAttribute('data-ready', '');
  }, [value, min, max]);

  function move(next: number) {
    const t = Math.max(min, Math.min(max, next));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ref.current?.scrollTo({ top: (t - min) * ROW, behavior: reduced ? 'instant' : 'smooth' });
  }
  function keyDown(e: KeyboardEvent<HTMLDivElement>) {
    const next: Record<string, number> = { ArrowUp: value - 1, ArrowDown: value + 1, PageUp: value - 10, PageDown: value + 10, Home: min, End: max };
    if (!(e.key in next)) return;
    e.preventDefault();
    const t = Math.max(min, Math.min(max, next[e.key]));
    onChange(t);
    e.currentTarget.scrollTop = (t - min) * ROW;
  }
  function endDrag(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const moved = drag.current.moved;
    ignoreClick.current = moved;
    drag.current = null;
    e.currentTarget.removeAttribute('data-dragging');
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (moved) move(min + Math.round(e.currentTarget.scrollTop / ROW));
  }
  const fmt = (v: number) => (unit === '년' ? String(v) : String(v).padStart(2, '0'));

  return (
    <div className="pdw-col">
      <div className="pdw-frame" data-spinning={spin ? '' : undefined}>
        <div ref={ref} className="pdw-wheel" role="spinbutton" tabIndex={0}
          aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value}${unit}`}
          onKeyDown={keyDown}
          onScroll={(e) => {
            const n = Math.max(min, Math.min(max, min + Math.round(e.currentTarget.scrollTop / ROW)));
            if (n !== value) onChange(n);
          }}
          onClick={(e) => {
            if (ignoreClick.current) { ignoreClick.current = false; return; }
            const item = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
            if (item) move(Number(item.dataset.v));
          }}
          onPointerDown={(e) => {
            ignoreClick.current = false;
            if (e.pointerType !== 'mouse' || e.button !== 0) return;
            drag.current = { y: e.clientY, top: e.currentTarget.scrollTop, moved: false };
            e.currentTarget.focus({ preventScroll: true });
          }}
          onPointerMove={(e) => {
            const s = drag.current;
            if (!s || (e.buttons & 1) === 0) return;
            if (Math.abs(e.clientY - s.y) > 4) {
              s.moved = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.setAttribute('data-dragging', '');
              e.currentTarget.scrollTop = s.top + s.y - e.clientY;
            }
          }}
          onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={() => { drag.current = null; }}>
          {Array.from({ length: max - min + 1 }, (_, i) => {
            const v = min + i;
            return <div key={v} data-v={v} data-d={Math.min(Math.abs(v - value), 2)} className="pdw-v" aria-hidden>{fmt(v)}{v === value && <span className="pdw-unit">{unit}</span>}</div>;
          })}
        </div>
        <span className="pdw-fallback" aria-hidden>{fmt(value)}{unit}</span>
        {spin && <DateReel value={value} min={min} max={max} unit={unit} format={fmt} spin={spin} onDone={onSpun} />}
      </div>
    </div>
  );
}

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** first~last(YYYY-MM-DD) 사이에서 연·월·일을 굴려 고른다. 한 칸을 바꿔 범위를 벗어나면 나머지 칸을 끝값으로 당긴다. intro를 주면 처음 보일 때 한 번 돌다가 멈춘다. */
export function PaperDateWheel({ value, first, last, onChange, colors, intro = false }: {
  value: string; first: string; last: string; onChange: (v: string) => void; colors: WheelColors; intro?: boolean;
}) {
  const { ref, spinning, stop } = useReel(intro);
  const [year, month, day] = spinning ? REEL_SPINS : [];
  const [fy, fm, fd] = first.split('-').map(Number);
  const [ly, lm, ld] = last.split('-').map(Number);
  const [y, m, d] = value.split('-').map(Number);
  const mMin = y === fy ? fm : 1;
  const mMax = y === ly ? lm : 12;
  const dMin = y === fy && m === fm ? fd : 1;
  const dMax = y === ly && m === lm ? ld : daysIn(y, m);
  function set(ny: number, nm: number, nd: number) {
    const cm = Math.min(ny === ly ? lm : 12, Math.max(ny === fy ? fm : 1, nm));
    const cd = Math.min(ny === ly && cm === lm ? ld : daysIn(ny, cm), Math.max(ny === fy && cm === fm ? fd : 1, nd));
    const next = iso(ny, cm, cd);
    if (next !== value) onChange(next);
  }
  return (
    <div ref={ref} className="pdw" role="group" aria-label="날짜 다이얼" onPointerDown={stop} onWheel={stop} onKeyDown={stop}>
      <style>{`
        .pdw { display: grid; grid-template-columns: 1.4fr 1fr 1fr; position: relative; }
        .pdw::before { content: ''; position: absolute; inset: ${PAD - 1}px 0; border-radius: 7px; background: color-mix(in srgb, var(--accent) 9%, transparent); pointer-events: none; }
        .pdw-col { min-width: 0; text-align: center; }
        .pdw-unit { margin: 3px 0 0 3px; font: 600 12px/1 sans-serif; }
        .pdw-frame { position: relative; }
        .pdw-col + .pdw-col .pdw-frame::before { content: ''; position: absolute; left: 0; top: ${PAD+7}px; height: ${ROW-14}px; border-left: 1px solid ${colors.hair}; pointer-events: none; }
        .pdw-wheel { position: relative; height: ${ROW * 3}px; overflow-y: auto; overscroll-behavior-y: contain; scroll-snap-type: y mandatory; scrollbar-width: none; padding-block: ${PAD}px; user-select: none; cursor: grab; touch-action: pan-y;
          -webkit-mask-image: linear-gradient(transparent, #000 26%, #000 74%, transparent); mask-image: linear-gradient(transparent, #000 26%, #000 74%, transparent); }
        .pdw-wheel::-webkit-scrollbar { display: none; }
        .pdw-wheel:not([data-ready]) { visibility: hidden; }
        .pdw-wheel[data-dragging] { cursor: grabbing; scroll-snap-type: none; }
        .pdw-wheel:focus-visible { outline: 1px solid ${colors.ink}; outline-offset: -1px; }
        .pdw-frame[data-spinning] .pdw-wheel { opacity: 0; }
        .pdw-v { height: ${ROW}px; display: flex; align-items: center; justify-content: center; scroll-snap-align: center;
          font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; color: ${colors.meta}; line-height: 1; }
        .pdw-v[data-d='0'] { font-size: clamp(17px, 7cqi, 21px); font-weight: 800; color: var(--accent); }
        .pdw-v[data-d='2'] { font-size: 14px; color: ${colors.hair}; }
        .pdw-fallback { position: absolute; left: 0; right: 0; top: ${PAD}px; height: ${ROW}px; display: flex; align-items: center; justify-content: center;
          font-family: 'Noto Serif KR', serif; font-size: clamp(17px, 7cqi, 21px); font-weight: 800; color: var(--accent); pointer-events: none; }
        .pdw-wheel[data-ready] + .pdw-fallback { display: none; }
      `}</style>
      <Wheel label="연도" unit="년" min={fy} max={ly} value={y} onChange={(v) => set(v, m, d)} spin={year} />
      <Wheel label="월" unit="월" min={mMin} max={mMax} value={m} onChange={(v) => set(y, v, d)} spin={month} />
      <Wheel label="일" unit="일" min={dMin} max={dMax} value={d} onChange={(v) => set(y, m, v)} spin={day} onSpun={stop} />
    </div>
  );
}
