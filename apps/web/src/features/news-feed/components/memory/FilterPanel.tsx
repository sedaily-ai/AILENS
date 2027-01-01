'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import print from './collectionPicker.module.css';

interface FilterPanelProps<T extends string> {
  options: readonly { id: T; name: string; art: CSSProperties }[];
  selected: readonly T[];
  onToggle: (id: T) => void;
  year: number | null;
  onYear: (year: number | null) => void;
  /** 고른 것을 모두 비운다. 목록은 적용을 눌러야 바뀐다. */
  onReset: () => void;
  onApply: () => void;
  /** 고치던 것을 버리고 닫는다. */
  onCancel: () => void;
  /** 검색 연도 옆 칸(고향 등). */
  beside?: ReactNode;
  children?: ReactNode;
}

/** 카드 뉴스와 이야기 목록이 함께 쓰는 필터 창. 적용을 눌러야 목록에 반영된다. */
export function FilterPanel<T extends string>({ options, selected, onToggle, year, onYear, onReset, onApply, onCancel, beside, children }: FilterPanelProps<T>) {
  const [yearText, setYearText] = useState(year ? String(year) : '');
  const type = (value: string) => {
    const text = value.replace(/\D/g, '').slice(0, 4);
    setYearText(text);
    const typed = Number(text);
    const next = text.length === 4 && typed >= 1960 && typed <= new Date().getFullYear() ? typed : null;
    if (next !== year) onYear(next);
  };
  return <div className={print.picker}>
    <div className={print.stepRow}>
      <label className={print.yearField}>
        <span>검색 연도<small>선택</small></span>
        <input className={print.year} value={yearText} onChange={event => type(event.target.value)} inputMode="numeric" placeholder="1988" aria-label="검색 연도" />
      </label>
      {beside}
    </div>
    <fieldset className={print.step}>
      <legend>관심사 선택 <small>중복 선택 가능</small></legend>
      <div className={print.stamps} data-many={options.length > 12 || undefined} style={{ '--cols': options.length } as CSSProperties}>
        {options.map(({ id, name, art }) => (
          <button key={id} type="button" aria-pressed={selected.includes(id)} onClick={() => onToggle(id)}>
            <span aria-hidden="true" className={print.art} style={art} />
            {selected.includes(id) && <Check aria-hidden="true" size={14} />}
            {name}
          </button>
        ))}
      </div>
    </fieldset>
    {children}
    <div className={print.pickFoot}>
      <span className={print.count} aria-live="polite">관심사 <b>{selected.length}</b>개 선택</span>
      <button type="button" className={print.reset} onClick={() => { setYearText(''); onReset(); }}>초기화</button>
      <button type="button" className={print.apply} onClick={onApply}><Check size={15} aria-hidden /> 적용</button>
      <button type="button" className={print.cancel} onClick={onCancel}><X size={15} aria-hidden /> 취소</button>
    </div>
  </div>;
}
