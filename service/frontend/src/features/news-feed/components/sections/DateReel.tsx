'use client';

// 홈에 들어올 때마다 날짜 다이얼이 슬롯머신처럼 한 번 돌고 연 → 월 → 일 순서로 멈추는 연출.
// 보이는 숫자만 덮어 돌린다. 고른 날짜와 다이얼의 스크롤 위치는 바뀌지 않는다.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { reelValue } from '../../lib/dateReel';
import s from './DateReel.module.css';

export type ReelSpin = { rows: number; ms: number };
/** 연·월·일 칸이 도는 칸 수와 시간. 뒤 칸일수록 오래 돌아 왼쪽부터 차례로 멈춘다. */
export const REEL_SPINS: ReelSpin[] = [{ rows: 26, ms: 1200 }, { rows: 38, ms: 1750 }, { rows: 50, ms: 2300 }];

/** 다이얼이 화면에 놓일 때마다 한 번 돈다. 다른 페이지에 갔다가 돌아와도 다시 돈다. */
export function useReel(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [spinning, setSpinning] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      setSpinning(true);
    }, { threshold: 0.6 });
    seen.observe(el);
    // 돌기 전에 먼저 만진 사람에게는 돌리지 않는다.
    const touched = () => seen.disconnect();
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    events.forEach((name) => el.addEventListener(name, touched, { once: true, passive: true }));
    return () => {
      seen.disconnect();
      events.forEach((name) => el.removeEventListener(name, touched));
    };
  }, [enabled]);
  const stop = useCallback(() => setSpinning(false), []);
  return { ref, spinning, stop };
}

/** 다이얼 한 칸 위에 덮는 숫자 띠. 위·가운데·아래 창을 나눠 가운데 흰 띠에서는 늘 진한 숫자로 보인다. */
export function DateReel({ value, min, max, unit, format, spin, onDone }: {
  value: number; min: number; max: number; unit: string; format: (v: number) => string; spin: ReelSpin; onDone?: () => void;
}) {
  return (
    <div className={s.reel} aria-hidden onAnimationEnd={onDone}>
      {[-1, 0, 1].map((place) => (
        <div key={place} className={s.window}>
          <div className={s.strip} style={{ '--rows': spin.rows, animationDuration: `${spin.ms}ms` } as CSSProperties}>
            {Array.from({ length: spin.rows + 2 }, (_, i) => {
              const v = reelValue(value + place, i - 1, min, max);
              return <div key={i} className="pdw-v" data-d={Math.abs(place)}>{v !== null && format(v)}{v !== null && place === 0 && <span className="pdw-unit">{unit}</span>}</div>;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
