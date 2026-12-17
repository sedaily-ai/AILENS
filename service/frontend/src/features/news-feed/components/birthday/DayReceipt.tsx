import { weekdayOf } from './lib/birthdayFrontPage';
import { barcodeBackground, dayReceiptContent } from './lib/dayReceipt';
import styles from './dayReceipt.module.css';

/** 영수증 한 장 — 어떤 날짜의 숫자. 저장된 것은 날짜·번호·제목뿐이라 숫자는 지금 계산한다. printing이면 발급기 밖으로 밀려 나오는 모션. */
export function DayReceipt({ date, no, headline, today, printing, sample }: { date: string; no: number; headline?: string | null; today: string; printing?: boolean; sample?: boolean }) {
  const { lines, elapsed, sources } = dayReceiptContent(date, headline ?? null, today);
  const [year, month, day] = date.split('-');
  return <article className={styles.receipt} data-printing={printing || undefined} data-sample={sample || undefined} aria-label={`${year}년 ${Number(month)}월 ${Number(day)}일 영수증`}>
    <p className={styles.brand}>AI LENS 타임머신 영수증</p>
    <p className={styles.no}>No.{String(no).padStart(3, '0')}</p>
    <h3 className={styles.date}>{year}.{month}.{day} <span>{weekdayOf(date)}요일</span></h3>
    {lines.length > 0
      ? <dl className={styles.lines}>
        {lines.map(line => <div key={line.label} data-wide={line.wide || undefined}>
          <dt>{line.label}{line.detail && <small>{line.detail}</small>}</dt>
          <dd>{line.value}</dd>
        </div>)}
      </dl>
      : <p className={styles.empty}>이 날은 모아 둔 숫자가 없어요.</p>}
    <p className={styles.total}><span>그날로부터</span><strong>{elapsed}</strong></p>
    {sources.length > 0 && <p className={styles.source}>출처 {sources.join('·')}</p>}
    <div className={styles.barcode} style={{ backgroundImage: barcodeBackground(date) }} aria-hidden="true" />
    <p className={styles.digits} aria-hidden="true">{date.replaceAll('-', '')}</p>
    <p className={styles.thanks}>{sample ? '예시 영수증' : '수첩에 모았어요'}</p>
  </article>;
}
