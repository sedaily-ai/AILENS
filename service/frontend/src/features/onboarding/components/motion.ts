'use client';

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';

// 형태 화면 그림(GlanceArt)의 움직임 엔진 — 시간 t의 함수로 SVG 속성을 매 프레임 갱신한다.
// 움직임 줄이기 설정이면 한 프레임(STILL_T)만 그려 정지 그림이 된다.
export const STILL_T = 0.3;

export type SetFn = (key: string, value: string, attr?: string) => void;
export type Draw = (t: number, set: SetFn) => void;

const subscribe = (cb: () => void) => {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 움직임 줄이기 설정이 아니면 true. */
export function useAnimate() {
  return !useSyncExternalStore(subscribe, prefersReduced, () => true);
}

export const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 요소에 ref + 초기 속성(SSR·정지 그림용)을 붙이는 훅. draw는 모듈 수준의 안정된 함수여야 한다. */
export function useRig(draw: Draw, animate: boolean) {
  const els = useRef<Record<string, SVGElement | null>>({});
  const init = useMemo(() => {
    const m: Record<string, string> = {};
    draw(STILL_T, (k, v, attr = 'transform') => {
      m[`${k}|${attr}`] = v;
    });
    return m;
  }, [draw]);
  useEffect(() => {
    if (!animate) return;
    const set: SetFn = (k, v, attr = 'transform') => els.current[`${k}|${attr}`]?.setAttribute(attr, v);
    const t0 = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      draw((now - t0) / 1000 + STILL_T, set);
      raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [animate, draw]);
  /** transform 조인트 */
  const J = (k: string) => ({
    ref: (el: SVGGElement | null) => {
      els.current[`${k}|transform`] = el;
    },
    transform: init[`${k}|transform`],
  });
  /** opacity 조인트 */
  const O = (k: string) => ({
    ref: (el: SVGGElement | null) => {
      els.current[`${k}|opacity`] = el;
    },
    opacity: init[`${k}|opacity`] as unknown as number,
  });
  /** 임의 속성 조인트 — 예: A('arc', 'stroke-dashoffset', 'strokeDashoffset')로 선 그리기를 움직인다. */
  const A = (k: string, attr: string, prop: string) => ({
    ref: (el: SVGElement | null) => {
      els.current[`${k}|${attr}`] = el;
    },
    [prop]: init[`${k}|${attr}`],
  });
  return { J, O, A };
}
