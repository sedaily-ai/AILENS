'use client';

import { createPortal } from 'react-dom';
import { DayReceipt } from './DayReceipt';
import styles from './dayReceipt.module.css';

/**
 * 종이 인쇄용 영수증 — 화면에는 보이지 않고, 인쇄할 때만 이 한 장이 나온다.
 * 페이지 나머지를 인쇄에서 빼려면 이 시트가 body 바로 아래에 있어야 해서 포털로 옮겨 둔다.
 */
export function PrintSheet({ date, no, headline, issuedAt, today }: { date: string; no: number; headline?: string | null; issuedAt?: string; today: string }) {
  // 발급기가 영수증을 보여 준 뒤(브라우저에서 영수증을 뽑은 뒤)에만 그려지므로 서버 렌더·하이드레이션에는 나오지 않는다.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div data-receipt-print className={`${styles.studio} ${styles.printSheet}`} aria-hidden="true">
      <style>{'@media print { body > *:not([data-receipt-print]) { display: none !important; } html, body { background: #fff !important; } @page { size: auto; margin: 12mm; } }'}</style>
      <DayReceipt date={date} no={no} headline={headline} issuedAt={issuedAt} today={today} />
    </div>,
    document.body,
  );
}

/** 브라우저의 인쇄 창을 연다. 취소하면 아무 일도 없다. */
export const printReceipt = () => window.print();
