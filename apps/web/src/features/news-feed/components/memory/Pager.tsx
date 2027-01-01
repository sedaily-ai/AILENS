import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { PAGE_GROUP, pageNumbers } from './lib/pageNumbers';
import styles from './pager.module.css';

interface PagerProps {
  label: string;
  /** 0부터 센다. */
  page: number;
  count: number;
  disabled?: boolean;
  onChange: (page: number) => void;
}

/** 카드 뉴스와 이야기 목록이 함께 쓰는 페이지 번호. */
export function Pager({ label, page, count, disabled = false, onChange }: PagerProps) {
  const numbers = pageNumbers(page, count);
  const first = numbers[0] ?? 0;
  return <nav className={styles.pager} aria-label={label}>
    <div className={styles.numbers}>
      <button type="button" aria-label="이전 5페이지" disabled={disabled || first === 0}
        onClick={() => onChange(first - PAGE_GROUP)}><ChevronsLeft size={13} aria-hidden /></button>
      {numbers.map(n => <button key={n} type="button" aria-label={`${n + 1}페이지`} aria-current={n === page ? 'page' : undefined}
        disabled={disabled} onClick={() => onChange(n)}>{n + 1}</button>)}
      <button type="button" aria-label="다음 5페이지" disabled={disabled || first + PAGE_GROUP >= count}
        onClick={() => onChange(first + PAGE_GROUP)}><ChevronsRight size={13} aria-hidden /></button>
    </div>
    <select className={styles.jump} aria-label="페이지 이동" value={page} disabled={disabled} onChange={event => onChange(Number(event.target.value))}>
      {Array.from({ length: count }, (_, n) => <option key={n} value={n}>{n + 1} / {count}</option>)}
    </select>
  </nav>;
}
