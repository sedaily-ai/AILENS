'use client';

import { useEffect, useRef } from 'react';
import { STAMP_COMPLETE, type Stamp } from './lib/receiptCollection';
import styles from './stampCelebration.module.css';

const CONFETTI = 40;
const COLORS = ['#ffd84d', '#1d4ed8', '#fffdf6', '#ff7a59'];
const AUTO_CLOSE_MS = 6000;

/** 같은 인덱스면 늘 같은 값 — 색종이 모양이 다시 그려도 바뀌지 않게 한다. */
const jitter = (index: number, salt: number) => ((Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453) % 1 + 1) % 1;

/**
 * 연대 도장이 완성되는 순간의 연출 — 화면 전체에 큰 도장이 쿵 찍히고 색종이가 쏟아진다.
 * 누르거나 Esc로 닫고, 가만히 두어도 몇 초 뒤 닫힌다. 모션을 줄인 설정이면 움직임 없이 도장만 보인다.
 */
export function StampCelebration({ stamp, onClose }: { stamp: Stamp; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const timer = window.setTimeout(onClose, AUTO_CLOSE_MS);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return <div className={styles.overlay} role="dialog" aria-label={`${stamp.label} 도장 완성`} onClick={onClose}>
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: CONFETTI }, (_, index) => <i key={index} style={{
        left: `${(index / CONFETTI) * 100 + jitter(index, 1) * 2}%`,
        width: `${8 + jitter(index, 2) * 12}px`, height: `${12 + jitter(index, 3) * 14}px`,
        background: COLORS[index % COLORS.length],
        animationDelay: `${jitter(index, 4) * 0.9}s`, animationDuration: `${1.8 + jitter(index, 5) * 1.6}s`,
        ['--sway' as string]: `${(jitter(index, 6) - 0.5) * 160}px`, ['--spin' as string]: `${(jitter(index, 7) - 0.5) * 900}deg`,
      }} />)}
    </div>
    <div className={styles.stage}>
      <div className={styles.stamp} aria-hidden="true">
        <small>{stamp.label}</small>
        <b>{stamp.count}</b>
        <span>완성</span>
      </div>
      <p className={styles.title}>{stamp.label} 도장 완성!</p>
      <p className={styles.sub}>영수증 {STAMP_COMPLETE}장을 모았어요</p>
      <button ref={close} type="button" className={styles.close} onClick={onClose}>수첩으로 돌아가기</button>
    </div>
  </div>;
}
