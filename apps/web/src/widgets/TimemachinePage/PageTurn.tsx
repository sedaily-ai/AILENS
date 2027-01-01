'use client';

import { useEffect, useRef, useState } from 'react';
import s from './Dial.module.css';

/** 줄(strip) 수 — 많을수록 말림이 매끄럽고 DOM이 무겁다. */
const DESKTOP_STRIPS = 44;
const MOBILE_STRIPS = 28;

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/**
 * 종이가 말려 넘어가는 연출. 부모(가운데 지면 카드)를 가득 채우고, 이전 지면(src)이 한쪽 가장자리부터 말려 걷히면서
 * 아래에 이미 놓인 새 지면이 드러난다. dir=1이면 오른쪽 끝에서 왼쪽으로, dir=-1이면 왼쪽 끝에서 오른쪽으로 넘어간다.
 * 지면을 세로 줄로 잘라 원통(반지름 R)에 감는 방식으로 3D 말림과 음영을 흉내 낸다.
 */
export function PageTurn({ src, dir, onDone }: { src: string; dir: 1 | -1; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const strips = useRef<(HTMLDivElement | null)[]>([]);
  const shades = useRef<(HTMLDivElement | null)[]>([]);
  const backs = useRef<(HTMLDivElement | null)[]>([]);
  const castA = useRef<HTMLDivElement>(null);
  const castB = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; h: number; sw: number; sh: number; ox: number; compact: boolean } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDone();
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      setFit({ w, h, compact: matchMedia('(max-width: 720px)').matches, sw: img.naturalWidth * k, sh: img.naturalHeight * k, ox: (w - img.naturalWidth * k) / 2 });
    };
    img.onerror = () => alive && onDone();
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src, onDone]);

  const count = fit?.compact ? MOBILE_STRIPS : DESKTOP_STRIPS;
  useEffect(() => {
    if (!fit) return;
    const { w: W } = fit;
    const sw = W / count;
    const R = W * (fit.compact ? 0.16 : 0.22);
    const duration = fit.compact ? 490 : 780;
    const layout = (p: number) => {
      const f = W - p * (W + 30); // 말림 축의 위치(진행 방향 기준 거리)
      for (let i = 0; i < count; i++) {
        const el = strips.current[i];
        if (!el) continue;
        const xc = (dir > 0 ? i + 0.5 : count - i - 0.5) * sw; // 진행 방향 기준 좌표
        const d = xc - f;
        let x = xc;
        let z = 0;
        let a = 0;
        let th = 0;
        if (d > 0) {
          if (d < Math.PI * R) {
            th = d / R;
            x = f + R * Math.sin(th);
            z = R * (1 - Math.cos(th));
            a = -th;
          } else {
            th = Math.PI;
            x = f - (d - Math.PI * R);
            z = 2 * R;
            a = -Math.PI;
          }
        }
        const realX = dir > 0 ? x : W - x;
        const rot = dir > 0 ? a : -a;
        el.style.transform = `translate3d(${realX - sw / 2}px,0,${z}px) rotateY(${rot}rad)`;
        const dark = 0.5 * Math.sin(th);
        const hl = th < 1.57 ? 0.26 * Math.max(0, Math.sin(th * 2)) : 0;
        const sh = shades.current[i];
        if (sh) sh.style.background = hl > 0.02 ? `rgba(255,250,235,${hl})` : `rgba(10,6,0,${dark})`;
        const bk = backs.current[i];
        if (bk) bk.style.boxShadow = `inset 0 0 0 100px rgba(60,40,10,${0.34 * Math.abs(Math.sin(th)) + 0.05})`;
      }
      const edge = f + R;
      const flap = f - (W - f - Math.PI * R);
      const show = p > 0.002 && p < 0.999;
      const fade = Math.min(1, p * 10);
      const a = castA.current;
      const b = castB.current;
      if (a) {
        const left = Math.max(0, edge);
        a.style.display = show ? '' : 'none';
        a.style.opacity = String(fade);
        a.style.width = '110px';
        a.style[dir > 0 ? 'left' : 'right'] = left + 'px';
        a.style[dir > 0 ? 'right' : 'left'] = 'auto';
        a.style.background = `linear-gradient(${dir > 0 ? 90 : 270}deg,rgba(0,0,0,.5),rgba(0,0,0,.18) 35%,transparent)`;
      }
      if (b) {
        const l = Math.max(0, flap);
        const wd = Math.max(0, edge - l);
        b.style.display = show && wd > 0 ? '' : 'none';
        b.style.opacity = String(fade);
        b.style.width = wd + 'px';
        b.style[dir > 0 ? 'left' : 'right'] = l + 'px';
        b.style[dir > 0 ? 'right' : 'left'] = 'auto';
        b.style.background = `linear-gradient(${dir > 0 ? 90 : 270}deg,rgba(0,0,0,.1),rgba(0,0,0,.26))`;
      }
    };
    let raf = 0;
    const start = performance.now();
    layout(0);
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      layout(ease(k));
      if (k < 1) raf = requestAnimationFrame(tick);
      else onDone();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fit, count, dir, onDone]);

  const sw = fit ? fit.w / count : 0;
  return (
    <div ref={box} className={s.turn} aria-hidden="true">
      {fit && (
        <div className={s.turnClip}>
          <div ref={castB} className={s.turnCast} />
          <div ref={castA} className={s.turnCast} />
          <div className={s.turnTop}>
            {Array.from({ length: count }, (_, i) => (
              <div key={i} ref={(el) => { strips.current[i] = el; }} className={s.turnStrip} style={{ width: sw + 0.8 }}>
                <div
                  className={s.turnFront}
                  style={{ backgroundImage: `url(${src})`, backgroundSize: `${fit.sw}px ${fit.sh}px`, backgroundPosition: `${fit.ox - i * sw}px 0` }}
                >
                  <div ref={(el) => { shades.current[i] = el; }} className={s.turnShade} />
                </div>
                <div ref={(el) => { backs.current[i] = el; }} className={s.turnBack} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
