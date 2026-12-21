'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { newspaperImageUrl, newspaperLargeUrl, newspaperPreviewUrl, newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import styles from './paperStack.module.css';

const WHEEL_STEP = 40;
const WHEEL_COOLDOWN = 280;
const DRAG_STEP = 40;

interface PaperStackProps {
  /** 보여 줄 지면 날짜(YYYY-MM-DD) 목록. */
  dates: readonly string[];
  index: number;
  onChange: (index: number) => void;
  /** 가운데 지면을 눌렀을 때. 없으면 이 컴포넌트의 전체 화면 크게 보기를 연다. */
  onOpen?: (date: string) => void;
  /** 날짜·장수 줄 오른쪽에 놓을 버튼들. */
  actions?: ReactNode;
  /** ← → 키로 넘길지. 같은 화면에 다른 키 처리가 있으면 false. */
  keys?: boolean;
}

/** 지면이 겹쳐 쌓여 있다가 옆으로 넘어가는 뷰어 — 보관함과 컬렉션이 함께 쓴다. */
export function PaperStack({ dates, index, onChange, onOpen, actions, keys = true }: PaperStackProps) {
  const at = Math.min(Math.max(0, index), Math.max(0, dates.length - 1));
  const date = dates[at];
  const [big, setBig] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const moved = useRef(false);
  const step = useRef<(delta: number) => void>(() => {});
  useEffect(() => {
    step.current = delta => onChange(Math.min(dates.length - 1, Math.max(0, at + delta)));
  });

  useEffect(() => {
    if (!keys || big) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      event.preventDefault();
      step.current(event.key === 'ArrowRight' ? 1 : -1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keys, big]);

  useEffect(() => {
    const el = stage.current;
    if (!el || big) return;
    let acc = 0;
    let last = 0;
    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      acc += event.deltaX;
      const now = Date.now();
      if (Math.abs(acc) >= WHEEL_STEP && now - last > WHEEL_COOLDOWN) {
        step.current(acc > 0 ? 1 : -1);
        acc = 0;
        last = now;
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [big]);

  // 크게 보기: Esc 는 이 창만 닫고 바깥 모달까지 닫지 않는다.
  useEffect(() => {
    if (!big) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.stopPropagation(); setBig(false); }
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.stopPropagation(); step.current(event.key === 'ArrowRight' ? 1 : -1); }
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [big]);

  if (!date) return null;
  const many = dates.length > 1;
  const koDay = date.replaceAll('-', '.');
  return <div className={styles.root}>
    <div className={styles.focus}>
      {many && <button type="button" className={`${styles.step} ${styles.prev}`} aria-label="이전 지면" disabled={at === 0} onClick={() => step.current(-1)}><ChevronLeft /></button>}
      <div className={styles.stage} ref={stage}
        onPointerDown={event => { drag.current = event.clientX; moved.current = false; }}
        onPointerUp={event => {
          if (drag.current === null) return;
          const dx = event.clientX - drag.current;
          drag.current = null;
          if (Math.abs(dx) >= DRAG_STEP) { moved.current = true; step.current(dx < 0 ? 1 : -1); setTimeout(() => { moved.current = false; }, 0); }
        }}
        onPointerCancel={() => { drag.current = null; }}>
        {dates.map((day, i) => {
          const off = i - at;
          if (Math.abs(off) > 2) return null;
          return <button key={day} type="button" className={off === 0 ? `${styles.paper} ${styles.on}` : styles.paper}
            style={{ '--o': off, '--a': Math.abs(off), zIndex: 10 - Math.abs(off) } as CSSProperties}
            aria-label={`${day} ${off === 0 ? '지면 크게 보기' : '지면 보기'}`} tabIndex={off === 0 ? 0 : -1}
            onClick={() => { if (moved.current) return; if (off !== 0) onChange(i); else if (onOpen) onOpen(day); else setBig(true); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={newspaperPreviewUrl(day)} alt={`${day} 서울경제 1면`} draggable={false}
              onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />
          </button>;
        })}
      </div>
      {many && <button type="button" className={`${styles.step} ${styles.next}`} aria-label="다음 지면" disabled={at === dates.length - 1} onClick={() => step.current(1)}><ChevronRight /></button>}
    </div>
    <div className={styles.meta} style={{ position: 'relative', zIndex: 30 }}>
      <div className={styles.when}>
        <b>{koDay}</b>
        {many && <span>{at + 1} / {dates.length}</span>}
      </div>
      <div className={styles.acts}>{actions}</div>
    </div>
    {many && <ul className={styles.strip} style={{ margin: 0, paddingTop: 40 }} aria-label="지면 목록">
      {dates.map((day, i) => <li key={day}>
        <button type="button" aria-label={`${day} 보기`} aria-current={i === at} onClick={() => onChange(i)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={newspaperThumbUrl(day)} alt="" loading="lazy" draggable={false} />
        </button>
      </li>)}
    </ul>}
    {big && <div className={styles.big} role="dialog" aria-modal="true" aria-label={`${koDay} 지면 크게 보기`} onClick={() => setBig(false)}>
      <button type="button" className={styles.bigClose} aria-label="닫기" onClick={() => setBig(false)}><X /></button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={date} src={newspaperLargeUrl(date)} alt={`${koDay} 서울경제 1면`} draggable={false} onClick={event => event.stopPropagation()}
        onError={event => { const el = event.currentTarget; if (el.getAttribute('src') !== newspaperImageUrl(date)) el.src = newspaperImageUrl(date); }} />
    </div>}
  </div>;
}
