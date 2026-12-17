'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BIRTHDAY_DATA } from './data/birthdayData';
import { BIRTHDAY_MARKET_PATH } from './data/birthdayRoutes';
import { calculate } from './lib/birthdayModel';
import { rememberBirthdaySelection } from './lib/birthdaySession';
import { receiptLines } from './lib/birthdayShare';
import { newestFirst, stampBoard, type CollectedReceipt } from './lib/receiptCollection';
import { useBirthdayToday } from './lib/useBirthdayToday';
import { useReceiptCollection } from './lib/useReceiptCollection';
import styles from './birthdayCollection.module.css';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const weekdayOf = (date: string) => WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

/** 영수증 수첩 — 모은 영수증과 연대별 도장판. 저장된 것은 날짜뿐이라 카드의 숫자는 번들 자료로 지금 계산한다. */
export function BirthdayCollection() {
  const router = useRouter();
  const today = useBirthdayToday();
  const { list, remove } = useReceiptCollection();
  const board = useMemo(() => stampBoard(list, today), [list, today]);
  const stamped = board.filter(stamp => stamp.count > 0).length;
  const receipts = useMemo(() => newestFirst(list), [list]);

  function open(date: string) {
    rememberBirthdaySelection({ date, mode: 'personal' });
    router.push(BIRTHDAY_MARKET_PATH);
  }

  return <div className={styles.book} data-clarity-mask="true">
    <header className={styles.head}>
      <p className={styles.eyebrow}>내 영수증 수첩</p>
      <h2 className={styles.heading}>{list.length ? `${list.length}장 모았어요` : '아직 모은 영수증이 없어요'}</h2>
      {list.length > 0 && <p className={styles.sub}>연대 도장 {stamped}/{board.length}</p>}
    </header>

    <ol className={styles.board} aria-label="연대별 도장">
      {board.map(stamp => <li key={stamp.decade} className={styles.slot} data-filled={stamp.count > 0 || undefined}>
        <span className={styles.stamp} aria-hidden="true">{stamp.count > 0 ? stamp.count : ''}</span>
        <span className={styles.slotLabel}>{stamp.label}<span className={styles.visuallyHidden}>{stamp.count > 0 ? ` ${stamp.count}장` : ' 비어 있음'}</span></span>
      </li>)}
    </ol>

    {receipts.length === 0
      ? <Link className={styles.start} href={BIRTHDAY_MARKET_PATH}>영수증 뽑으러 가기</Link>
      : <>
        <ul className={styles.receipts}>
          {receipts.map(receipt => <ReceiptCard key={receipt.date} receipt={receipt} onOpen={open} onRemove={remove} />)}
        </ul>
        <Link className={styles.more} href={BIRTHDAY_MARKET_PATH}>다른 날 영수증 뽑기</Link>
      </>}
  </div>;
}

function ReceiptCard({ receipt, onOpen, onRemove }: { receipt: CollectedReceipt; onOpen: (date: string) => void; onRemove: (date: string) => void }) {
  const lines = useMemo(() => receiptLines(calculate(receipt.date, BIRTHDAY_DATA, 'personal'), 'personal').slice(0, 2), [receipt.date]);
  const label = receipt.date.replaceAll('-', '.');
  return <li className={styles.receipt}>
    <p className={styles.no}>No.{String(receipt.no).padStart(3, '0')}</p>
    <h3 className={styles.date}>{label} <span>{weekdayOf(receipt.date)}</span></h3>
    <dl className={styles.lines}>
      {lines.map(line => <div key={line.label}><dt>{line.label}</dt><dd>{line.value}</dd></div>)}
    </dl>
    <div className={styles.actions}>
      <button type="button" className={styles.open} onClick={() => onOpen(receipt.date)}>다시 보기</button>
      <button type="button" className={styles.remove} onClick={() => onRemove(receipt.date)} aria-label={`${label} 영수증 빼기`}>빼기</button>
    </div>
  </li>;
}
