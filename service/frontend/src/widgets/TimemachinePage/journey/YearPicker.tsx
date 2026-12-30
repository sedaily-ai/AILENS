'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import s from './journey.module.css';

/** 연도 선택창. 맨 위 체크박스를 켜면 아래 카드 목록도 그해 카드만 보여 준다(기본 select에는 체크박스를 넣을 수 없다). */
export function YearPicker({ years, value, count, only, onYear, onOnly }: {
  years: readonly number[];
  value: number;
  /** 고른 해의 카드 수. */
  count: number;
  only: boolean;
  onYear: (year: number) => void;
  onOnly: (only: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const list = root.current?.querySelector<HTMLElement>('ul');
    const current = list?.querySelector<HTMLElement>('[aria-current]');
    if (list && current) list.scrollTop = current.offsetTop - list.clientHeight / 2;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className={s.yearPicker} ref={root}>
    <button ref={toggle} type="button" aria-expanded={open} aria-label={`연도 선택, 현재 ${value}년`} onClick={() => setOpen(!open)}>
      {value}년 <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div role="group" aria-label="연도 선택">
      <label>
        <input type="checkbox" checked={only} disabled={!count} onChange={event => { onOnly(event.target.checked); setOpen(false); }} />
        {count ? `${value}년 카드 모두 보기` : `${value}년 카드 없음`}
      </label>
      <ul>{years.map(year => <li key={year}>
        <button type="button" aria-current={year === value || undefined} onClick={() => onYear(year)}>{year}년</button>
      </li>)}</ul>
    </div>}
  </div>;
}
