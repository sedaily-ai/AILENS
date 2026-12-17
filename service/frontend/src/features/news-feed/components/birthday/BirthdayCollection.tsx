'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SITE_URL } from '@/shared/constants/site';
import { InkFilter } from './InkFilter';
import { BIRTHDAY_MARKET_PATH } from './data/birthdayRoutes';
import { rememberBirthdaySelection } from './lib/birthdaySession';
import { weekdayOf } from './lib/birthdayFrontPage';
import { dayReceiptContent } from './lib/dayReceipt';
import { deliverImage, drawBookImage } from './lib/receiptImage';
import { STAMP_COMPLETE, newestFirst, stampBoard, type CollectedReceipt } from './lib/receiptCollection';
import { useBirthdayToday } from './lib/useBirthdayToday';
import { useReceiptCollection } from './lib/useReceiptCollection';
import { useRenderedImage } from './lib/useRenderedImage';
import styles from './birthdayCollection.module.css';

/**
 * 영수증 수첩(/birthday-market/collection) — 내 생일 타임머신에서 모은 영수증과 연대별 도장판.
 * 저장된 것은 날짜·번호·그날 제목뿐이라 카드의 숫자는 번들 자료로 지금 계산한다.
 */
export function BirthdayCollection() {
  const router = useRouter();
  const today = useBirthdayToday();
  const { list, remove } = useReceiptCollection();
  const board = useMemo(() => stampBoard(list, today), [list, today]);
  const stamped = board.filter(stamp => stamp.count > 0).length;
  const done = board.filter(stamp => stamp.done).length;
  const receipts = useMemo(() => newestFirst(list), [list]);

  // 수첩 이미지는 모은 영수증이 바뀔 때 미리 그려 둔다 — 공유 창은 버튼을 누른 순간에 열어야 한다.
  const [status, setStatus] = useState('');
  const image = useRenderedImage(list.length === 0 ? null : `${list.length}-${list.map(receipt => receipt.no).join(',')}`, canvas => drawBookImage(canvas, { list, today }), '내 영수증 수첩 모았어요 연대 도장 완성 최근 영수증 AI LENS 타임머신');
  async function deliver(mode: 'share' | 'save') {
    if (!image.blob.current) { setStatus('이미지를 만드는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
    const result = await deliverImage(image.blob.current, 'lens-receipt-book.png', mode, { title: '내 영수증 수첩', text: `영수증 ${list.length}장을 모았어요 · AI LENS 타임머신`, url: `${SITE_URL}${BIRTHDAY_MARKET_PATH}` });
    setStatus(result === 'shared' ? '공유했어요.' : result === 'saved' ? (mode === 'share' ? '이 기기에서는 바로 공유할 수 없어 이미지로 저장했어요.' : '이미지로 저장했어요.') : '');
  }

  function open(date: string) {
    rememberBirthdaySelection({ date, mode: 'personal' });
    router.push(BIRTHDAY_MARKET_PATH);
  }

  return <div className={styles.book} data-clarity-mask="true">
    <InkFilter />
    <header className={styles.head}>
      <p className={styles.eyebrow}>내 영수증 수첩</p>
      <h2 className={styles.heading}>{list.length ? `${list.length}장 모았어요` : '아직 모은 영수증이 없어요'}</h2>
      {list.length > 0 && <>
        <p className={styles.sub}>연대 도장 {stamped}/{board.length} · 완성 {done}개 <span>({STAMP_COMPLETE}장을 모으면 완성)</span></p>
        <div className={styles.share}>
          <button type="button" className={styles.shareButton} onClick={() => void deliver('share')} disabled={!image.ready}>수첩 공유하기</button>
          <button type="button" className={styles.shareButtonQuiet} onClick={() => void deliver('save')} disabled={!image.ready}>이미지 저장</button>
          <p className={styles.shareStatus} role="status">{status}</p>
        </div>
      </>}
    </header>

    <ol className={styles.board} aria-label="연대별 도장">
      {board.map(stamp => <li key={stamp.decade} className={styles.slot} data-filled={stamp.count > 0 || undefined} data-done={stamp.done || undefined}>
        <span className={styles.stamp} aria-hidden="true">
          <small>{stamp.label}</small>
          <b>{stamp.count}</b>
          <i>완성</i>
        </span>
        <span className={styles.visuallyHidden}>{stamp.label} {stamp.done ? `완성, ${stamp.count}장` : stamp.count > 0 ? `${stamp.count}장, 완성까지 ${STAMP_COMPLETE - stamp.count}장` : '비어 있음'}</span>
      </li>)}
    </ol>

    {receipts.length === 0
      ? <Link className={styles.start} href={BIRTHDAY_MARKET_PATH}>영수증 뽑으러 가기</Link>
      : <>
        <ul className={styles.receipts}>
          {receipts.map(receipt => <ReceiptCard key={receipt.date} receipt={receipt} today={today} onOpen={open} onRemove={remove} />)}
        </ul>
        <Link className={styles.more} href={BIRTHDAY_MARKET_PATH}>다른 날 영수증 뽑기</Link>
      </>}
  </div>;
}

function ReceiptCard({ receipt, today, onOpen, onRemove }: { receipt: CollectedReceipt; today: string; onOpen: (date: string) => void; onRemove: (date: string) => void }) {
  // 카드에는 숫자 두 줄과 그날 제목만 — 전체는 '다시 보기'로 꺼낸다.
  const { lines } = useMemo(() => dayReceiptContent(receipt.date, receipt.headline ?? null, today), [receipt.date, receipt.headline, today]);
  const numbers = lines.filter(line => !line.wide).slice(0, 2);
  const label = receipt.date.replaceAll('-', '.');
  return <li className={styles.card}><article className={styles.receipt}>
    <p className={styles.no}>No.{String(receipt.no).padStart(3, '0')}</p>
    <h3 className={styles.date}>{label} <span>{weekdayOf(receipt.date)}</span></h3>
    <dl className={styles.lines}>
      {numbers.map(line => <div key={line.label}><dt>{line.label}</dt><span className={styles.leader} aria-hidden="true" /><dd>{line.value}</dd></div>)}
    </dl>
    {receipt.headline && <p className={styles.headline}>{receipt.headline}</p>}
    <div className={styles.actions}>
      <button type="button" className={styles.open} onClick={() => onOpen(receipt.date)}>다시 보기</button>
      <button type="button" className={styles.remove} onClick={() => onRemove(receipt.date)} aria-label={`${label} 영수증 빼기`}>빼기</button>
    </div>
  </article></li>;
}
