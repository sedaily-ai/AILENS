import { weekdayOf } from './lib/birthdayFrontPage';
import { barcodeBackground, dayReceiptContent, issuedDate } from './lib/dayReceipt';
import styles from './dayReceipt.module.css';

/**
 * 영수증 한 장 — 어떤 날짜의 숫자. 저장된 것은 날짜·번호·제목·발급 시각뿐이라 숫자는 지금 계산한다.
 * printing이면 발급기 밖으로 한 칸씩 끊겨 나오고 끝나면 '발급 완료' 도장이 찍힌다. sample은 예시(흐리게, 도장 없음).
 */
export function DayReceipt({ date, no, headline, today, issuedAt, printing, sample }: {
  date: string; no: number; headline?: string | null; today: string; issuedAt?: string; printing?: boolean; sample?: boolean;
}) {
  const { lines, elapsed, sources } = dayReceiptContent(date, headline ?? null, today);
  const [year, month, day] = date.split('-');
  return <article className={styles.receipt} data-printing={printing || undefined} data-sample={sample || undefined} aria-label={`${year}년 ${Number(month)}월 ${Number(day)}일 영수증`}>
    <header className={styles.top}>
      <p className={styles.brand}>AI LENS</p>
      <p className={styles.kind}>TIME RECEIPT · 타임머신 영수증</p>
    </header>
    <p className={styles.meta}><span>No.{String(no).padStart(3, '0')}</span><span>발급 {issuedDate(issuedAt, today).replaceAll('-', '.')}</span></p>
    <h3 className={styles.date}>{year}.{month}.{day}<span>{weekdayOf(date)}요일</span></h3>
    {lines.length > 0
      ? <dl className={styles.lines}>
        {lines.map(line => <div key={line.label} data-wide={line.wide || undefined}>
          <dt>{line.label}{line.detail && <small>{line.detail}</small>}</dt>
          {!line.wide && <span className={styles.leader} aria-hidden="true" />}
          <dd>{line.value}</dd>
        </div>)}
      </dl>
      : <p className={styles.empty}>이 날은 모아 둔 숫자가 없어요.</p>}
    <p className={styles.total}><span>그날로부터</span><strong>{elapsed}</strong></p>
    {sources.length > 0 && <p className={styles.source}>출처 {sources.join(' · ')}</p>}
    <div className={styles.barcode} style={{ backgroundImage: barcodeBackground(date) }} aria-hidden="true" />
    <p className={styles.digits} aria-hidden="true">{date.replaceAll('-', '')}</p>
    <p className={styles.thanks}>{sample ? '예시 영수증' : '그날을 이용해 주셔서 감사합니다'}</p>
    {!sample && <p className={styles.seal} aria-hidden="true"><b>발급 완료</b><i>{year}.{month}.{day}</i></p>}
  </article>;
}
