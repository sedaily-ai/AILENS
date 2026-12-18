import { barcodeBackground } from '../birthday/lib/dayReceipt';
import type { IndicatorRow } from './lib/indicators';
import { anonymousHandle, type Visibility } from './lib/memoryModel';
import styles from './memory.module.css';

/**
 * 추억 영수증 — 서울경제 뉴스 발행 영수증. 가짜 가격 대신 그날의 실제 경제 지표(최저시급·원/달러 환율·당시 물가)를 싣는다.
 * 영수증에는 카드번호·승인번호·결제금액처럼 보이는 항목을 넣지 않는다. 추억 번호는 추억의 날짜 + 만든 시각이다.
 * rows가 null이면 지표를 아직 받는 중. preview면 아직 서랍에 저장하기 전이라 인장이 흐리게 '예고'로 찍힌다(저장하면 선명해진다).
 */
export function MemoryReceipt({ date, serial, createdAt, visibility, handle, photo, rows, level, preview, printing }: {
  date: string; serial: string; createdAt: string; visibility: Visibility; /** 공개 기록의 익명 닉네임. 없으면 추억 번호에서 만든다. */ handle?: string;
  photo: string | null; rows: IndicatorRow[] | null; level: number; preview?: boolean; printing?: boolean;
}) {
  const time = /^\d{8}-\d{6}$/.test(serial)
    ? [serial.slice(9,11),serial.slice(11,13),serial.slice(13)].join(':')
    : new Date(Date.parse(createdAt) + 9 * 3_600_000).toISOString().slice(11, 19);
  return <article className={styles.receipt} data-printing={printing || undefined} aria-label="추억 영수증">
    <h2 className={styles.receiptTitle}>서울경제 뉴스 발행 영수증</h2>
    <p className={styles.receiptEn}>SEOUL ECONOMY NEWS RECEIPT</p>
    <hr className={styles.dash} />
    <dl className={styles.rows}>
      <div><dt>발행일</dt><dd>{date} {time}</dd></div>
      <div><dt>추억 번호</dt><dd>{serial}</dd></div>
      <div><dt>기록자</dt><dd>{visibility === 'public' ? `익명 ${handle ?? anonymousHandle(serial)}` : '나만 보기'}</dd></div>
    </dl>
    {photo && <>
      <hr className={styles.dash} />
      {/* 1-bit 도트 변환본(데이터 URL). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.receiptPhoto} src={photo} alt="내가 올린 사진(영수증용 도트)" />
    </>}
    <hr className={styles.dash} />
    {rows === null ? <p className={styles.noIndicators} role="status">그날의 지표를 찾고 있어요.</p>
      : rows.length === 0 ? <p className={styles.noIndicators}>이 날은 기록된 지표가 없어요.</p>
        : <ul className={styles.indicators}>
          {rows.map(row => <li key={row.key} className={styles.indicator}>
            <div><span>{row.label}</span><b>{row.value}</b></div>
            <small>{row.basis} · 출처 {row.source}</small>
          </li>)}
        </ul>}
    <hr className={styles.dash} />
    <p className={styles.thanks}>그날의 기록이 오늘의 1면이 됩니다.<br />서울경제 타임머신과 함께해 주셔서 감사합니다.</p>
    <p className={styles.seal} data-preview={preview || undefined} aria-label={preview ? `영수증 수집가 Lv.${level} 예고` : `영수증 수집가 Lv.${level}`}>
      <span>★ 영수증 수집가 ★</span>
      <b>Lv.{level}</b>
    </p>
    <div className={styles.barcode} style={{ backgroundImage: barcodeBackground(serial) }} aria-hidden="true" />
    <p className={styles.serial} aria-hidden="true">{serial.replace('-', '')}</p>
  </article>;
}
