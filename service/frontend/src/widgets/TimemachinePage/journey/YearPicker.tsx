'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import s from './journey.module.css';

/** 첫 화면의 연도 선택창. 위쪽 신문 1면과 카드 두 장에만 쓰고, 아래 카드·이야기 목록에는 영향을 주지 않는다. */
export function YearPicker({ years, value, onYear }: { years: readonly number[]; value: number; onYear: (year: number) => void }) {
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
  const choose = (year: number) => {
    onYear(year);
    setOpen(false);
    toggle.current?.focus();
  };
  return <div className={s.yearPicker} ref={root}>
    <button ref={toggle} type="button" aria-expanded={open} aria-label={`연도 선택, 현재 ${value}년`} onClick={() => setOpen(!open)}>
      {value}년 <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div role="group" aria-label="연도 선택">
      <ul>{years.map(year => <li key={year}>
        <button type="button" aria-current={year === value || undefined} onClick={() => choose(year)}>{year}년</button>
      </li>)}</ul>
    </div>}
  </div>;
}
