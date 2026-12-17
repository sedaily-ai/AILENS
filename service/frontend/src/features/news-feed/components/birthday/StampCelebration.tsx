'use client';

import { useEffect, useRef } from 'react';
import styles from './stampCelebration.module.css';

const CONFETTI = 40;
const COLORS = ['#f4f1ea', '#d9d4c7', '#b91c1c', '#fbf9f3'];
const AUTO_CLOSE_MS = 6000;

/** 같은 인덱스면 늘 같은 값 — 색종이 모양이 다시 그려도 바뀌지 않게 한다. */
const jitter = (index: number, salt: number) => ((Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453) % 1 + 1) % 1;

export interface CelebrationContent {
  /** 도장 윗줄 작은 글자(예: 수집가). */
  label: string;
  /** 도장 가운데 큰 글자(예: Lv.2). */
  big: string;
  /** 도장 아랫줄(예: 승급). */
  foot: string;
  title: string;
  sub: string;
}

/**
 * 도장이 새로 찍히는 순간의 연출 — 화면 전체에 큰 인장이 쿵 찍히고 색종이가 쏟아진다. 영수증 수집가 레벨이 오를 때 쓴다.
 * 누르거나 Esc로 닫고, 가만히 두어도 몇 초 뒤 닫힌다. 모션을 줄인 설정이면 움직임 없이 인장만 보인다.
 */
export function StampCelebration({ content, onClose }: { content: CelebrationContent; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const timer = window.setTimeout(onClose, AUTO_CLOSE_MS);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  return <div className={styles.overlay} role="dialog" aria-label={content.title} onClick={onClose}>
    <div className={styles.confetti} aria-hidden="true">
      {Array.from({ length: CONFETTI }, (_, index) => <i key={index} style={{
        left: `${(index / CONFETTI) * 100 + jitter(index, 1) * 2}%`,
        width: `${8 + jitter(index, 2) * 12}px`, height: `${12 + jitter(index, 3) * 14}px`,
        background: COLORS[index % COLORS.length],
        animationDelay: `${jitter(index, 4) * 0.9}s`, animationDuration: `${1.8 + jitter(index, 5) * 1.6}s`,
        ['--sway' as string]: `${(jitter(index, 6) - 0.5) * 160}px`, ['--spin' as string]: `${(jitter(index, 7) - 0.5) * 900}deg`,
      }} />)}
    </div>
    <div className={styles.stage} onClick={event => event.stopPropagation()}>
      <div className={styles.stamp} aria-hidden="true">
        <small>{content.label}</small>
        <b>{content.big}</b>
        <span>{content.foot}</span>
      </div>
      <p className={styles.title}>{content.title}</p>
      <p className={styles.sub}>{content.sub}</p>
      <button ref={close} type="button" className={styles.close} onClick={onClose}>닫기</button>
    </div>
  </div>;
}
