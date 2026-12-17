'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { InkFilter } from './InkFilter';
import { SITE_URL } from '@/shared/constants/site';
import { deliverImage, drawBookImage } from './lib/receiptImage';
import { useRenderedImage } from './lib/useRenderedImage';
import { BIRTHDAY_MARKET_PATH } from './data/birthdayRoutes';
import { SAMPLE_RECEIPTS } from './data/sampleReceipts';
import { rememberBirthdaySelection } from './lib/birthdaySession';
import { weekdayOf } from './lib/birthdayFrontPage';
import { dayReceiptContent } from './lib/dayReceipt';
import { STAMP_COMPLETE, newestFirst, stampBoard, type CollectedReceipt } from './lib/receiptCollection';
import { useBirthdayToday } from './lib/useBirthdayToday';
import { useReceiptCollection } from './lib/useReceiptCollection';
import styles from './birthdayCollection.module.css';

/**
 * 영수증 수첩 — 모은 영수증과 연대별 도장판. 저장된 것은 날짜·번호·그날 제목뿐이라 카드의 숫자는 번들 자료로 지금 계산한다.
 * embedded는 타임머신 페이지 안에 놓일 때(발급기가 바로 위에 있어 '뽑으러 가기' 링크가 필요 없고, 카드는 그 발급기에서 다시 꺼낸다).
 */
export function BirthdayCollection({ embedded = false, onOpen }: { embedded?: boolean; onOpen?: (date: string) => void }) {
  const router = useRouter();
  const today = useBirthdayToday();
  const { list: collected, remove } = useReceiptCollection();
  // 타임머신 페이지 안에서 아직 한 장도 없으면 예시 수첩(목업)을 보여 준다 — 저장하지 않고, 첫 영수증을 뽑으면 사라진다.
  const sample = embedded && collected.length === 0;
  const list = sample ? SAMPLE_RECEIPTS : collected;
  const board = useMemo(() => stampBoard(list, today), [list, today]);
  const stamped = board.filter(stamp => stamp.count > 0).length;
  const done = board.filter(stamp => stamp.done).length;
  const receipts = useMemo(() => newestFirst(list), [list]);

  // 수첩 이미지는 모은 영수증이 바뀔 때 미리 그려 둔다 — 공유 창은 버튼을 누른 순간에 열어야 한다. 예시 수첩은 공유하지 않는다.
  const [status, setStatus] = useState('');
  const image = useRenderedImage(sample || list.length === 0 ? null : `${list.length}-${list.map(receipt => receipt.no).join(',')}`, canvas => drawBookImage(canvas, { list, today }), '내 영수증 수첩 모았어요 연대 도장 완성 최근 영수증 AI LENS 타임머신');
  async function deliver(mode: 'share' | 'save') {
    if (!image.blob.current) { setStatus('이미지를 만드는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
    const done = await deliverImage(image.blob.current, 'lens-receipt-book.png', mode, { title: '내 영수증 수첩', text: `영수증 ${list.length}장을 모았어요 · AI LENS 타임머신`, url: `${SITE_URL}/timemachine` });
    setStatus(done === 'shared' ? '공유했어요.' : done === 'saved' ? (mode === 'share' ? '이 기기에서는 바로 공유할 수 없어 이미지로 저장했어요.' : '이미지로 저장했어요.') : '');
  }

  function open(date: string) {
    if (onOpen) { onOpen(date); return; }
    rememberBirthdaySelection({ date, mode: 'personal' });
    router.push(BIRTHDAY_MARKET_PATH);
  }

  return <div className={styles.book} data-embedded={embedded || undefined} data-clarity-mask="true">
    {/* 타임머신 페이지에서는 발급기가 이미 도장 필터를 두었으므로 따로 둘 때만 넣는다. */}
    {!embedded && <InkFilter />}
    <header className={styles.head}>
      <p className={styles.eyebrow}>{sample ? '영수증 수첩 · 예시' : '내 영수증 수첩'}</p>
      <h2 className={styles.heading}>{sample ? '이렇게 모여요' : list.length ? `${list.length}장 모았어요` : '아직 모은 영수증이 없어요'}</h2>
      {sample
        ? <p className={styles.sub}>카드를 누르거나 위에서 날짜를 골라 첫 영수증을 뽑으면 내 수첩이 시작돼요.</p>
        : list.length > 0 && <p className={styles.sub}>연대 도장 {stamped}/{board.length} · 완성 {done}개 <span>({STAMP_COMPLETE}장을 모으면 완성)</span></p>}
      {!sample && list.length > 0 && <div className={styles.share}>
        <button type="button" className={styles.shareButton} onClick={() => void deliver('share')} disabled={!image.ready}>수첩 공유하기</button>
        <button type="button" className={styles.shareButtonQuiet} onClick={() => void deliver('save')} disabled={!image.ready}>이미지 저장</button>
        <p className={styles.shareStatus} role="status">{status}</p>
      </div>}
    </header>

    <ol className={styles.board} aria-label="연대별 도장" data-sample={sample || undefined}>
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
      ? !embedded && <Link className={styles.start} href={BIRTHDAY_MARKET_PATH}>영수증 뽑으러 가기</Link>
      : <>
        <ul className={styles.receipts} data-sample={sample || undefined}>
          {receipts.map(receipt => <ReceiptCard key={receipt.date} receipt={receipt} today={today} sample={sample} onOpen={open} onRemove={remove} />)}
        </ul>
        {!embedded && <Link className={styles.more} href={BIRTHDAY_MARKET_PATH}>다른 날 영수증 뽑기</Link>}
      </>}
  </div>;
}

function ReceiptCard({ receipt, today, sample, onOpen, onRemove }: { receipt: CollectedReceipt; today: string; sample: boolean; onOpen: (date: string) => void; onRemove: (date: string) => void }) {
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
      <button type="button" className={styles.open} onClick={() => onOpen(receipt.date)}>{sample ? '뽑아 보기' : '다시 보기'}</button>
      {!sample && <button type="button" className={styles.remove} onClick={() => onRemove(receipt.date)} aria-label={`${label} 영수증 빼기`}>빼기</button>}
    </div>
  </article></li>;
}
