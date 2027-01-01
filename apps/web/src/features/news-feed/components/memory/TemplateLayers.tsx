import { FRONT_PAGE_RULES, weekdayOf } from '../birthday/lib/birthdayFrontPage';
import { barcodeBackground } from '../birthday/lib/dayReceipt';
import type { ArticlesState, MemoryArticle } from './lib/dayArticles';
import type { IndicatorRow } from './lib/indicators';
import { anonymousHandle, type Visibility } from './lib/memoryModel';
import { FRONT, RECEIPT, place, type Box } from './lib/templateSlots';
import styles from './templateStage.module.css';

const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

/** 1면 층 — 제호 박스, 발행일, 사진과 사용자 헤드라인, 그날 서울경제 톱기사 3건(스펙 3.2). 글자는 모두 실제 DOM 텍스트다. */
export function FrontLayer({ date, headline, photo, articles, onOpenArticle }: {
  date: string; headline: string; photo: string | null; articles: ArticlesState; onOpenArticle: (article: MemoryArticle) => void;
}) {
  // 헤드라인은 사진 아래 띠에 얹는다 — 짧으면 한 줄로 크게, 길면 두 줄로 줄인다.
  const headlineSize = headline.length <= 22 ? 24 : 17;
  const first = FRONT.columns[0], last = FRONT.columns[2];
  const columnsArea: Box = { x: first.x, y: first.y, w: last.x + last.w - first.x, h: first.h };
  return <>
    <div className={`${styles.slot} ${styles.box}`} style={place(FRONT.mastLeft)}>창간 {koDate(FRONT_PAGE_RULES.founded)}</div>
    <h2 className={`${styles.slot} ${styles.title}`} style={place(FRONT.mastTitle)}>서울경제</h2>
    <div className={`${styles.slot} ${styles.box}`} style={place(FRONT.mastRight)}>나만의 특별판</div>
    <p className={`${styles.slot} ${styles.dateLine}`} style={place(FRONT.mastDate)}>{koDate(date)} {weekdayOf(date)}요일</p>
    <figure className={`${styles.slot} ${styles.photo}`} style={place(FRONT.photo)}>
      {/* 변환된 데이터 URL이라 next/image가 필요 없다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo ? <img src={photo} alt="내가 올린 사진(신문용 하프톤)" /> : <p className={styles.photoEmpty}>사진 없이 만든 1면이에요</p>}
      <h3 className={styles.headline} style={{ fontSize: headlineSize, minHeight: headline.length <= 22 ? 38 : 46 }}><span>{headline}</span></h3>
    </figure>
    {articles.status === 'ok'
      ? FRONT.columns.map((slot, index) => {
        const article = articles.articles[index];
        return article ? <section key={article.id} className={`${styles.slot} ${styles.column}`} style={place(slot)}>
          <h3>{article.title}</h3>
          <p>{article.summary}</p>
          <button type="button" onClick={() => onOpenArticle(article)}>기사 전문 보기 →</button>
        </section> : null;
      })
      : <p className={`${styles.slot} ${styles.columnNote}`} style={{ ...place(columnsArea), display: 'grid', placeItems: 'center' }} role="status">
        {articles.status === 'loading' ? '그날 서울경제 기사를 찾고 있어요.' : articles.status === 'error' ? '그날 기사를 불러오지 못했어요.' : '그날 지면 아카이브가 비어 있어요. 가까운 평일을 골라 보세요.'}
      </p>}
  </>;
}

/**
 * 영수증 층 — 감열지 템플릿의 점선 구획 위에 그날의 실제 경제 지표를 찍는다(가짜 가격·카드번호 없음).
 * printing이면 글자가 위에서 아래로 한 줄씩 찍히고 인장이 마지막에 눌린다. preview면 인장이 흐린 '예고'다.
 */
export function ReceiptLayer({ date, serial, createdAt, visibility, handle, photo, rows, level, preview, printing }: {
  date: string; serial: string; createdAt: string; visibility: Visibility; handle?: string; photo: string | null;
  rows: IndicatorRow[] | null; level: number; preview: boolean; printing?: boolean;
}) {
  const at = (slot: Box) => place(slot, RECEIPT.sheet);
  const time = new Date(Date.parse(createdAt) + 9 * 3_600_000).toISOString().slice(11, 19);
  // 사진이 있으면 지표 영역을 그만큼 아래로 내린다.
  const indicators: Box = photo ? { ...RECEIPT.indicators, y: RECEIPT.photo.y + RECEIPT.photo.h + 8, h: RECEIPT.indicators.h - RECEIPT.photo.h - 8 } : RECEIPT.indicators;
  return <div className={styles.sheet} style={place(RECEIPT.sheet)} aria-label="추억 영수증" role="group">
    <div className={styles.printed} data-printing={printing || undefined}>
      <div className={styles.slot} style={at(RECEIPT.header)}>
        <div className={styles.rTitleBlock}><h2 className={styles.rTitle}>서울경제 뉴스 발행 영수증</h2><p className={styles.rEn}>SEOUL ECONOMY NEWS RECEIPT</p></div>
      </div>
      <dl className={`${styles.slot} ${styles.rows}`} style={at(RECEIPT.meta)}>
        <div><dt>발행일</dt><dd>{date} {time}</dd></div>
        <div><dt>추억 번호</dt><dd>{serial}</dd></div>
        <div><dt>기록자</dt><dd>{visibility === 'public' ? `익명 ${handle ?? anonymousHandle(serial)}` : '나만 보기'}</dd></div>
      </dl>
      {photo && <div className={styles.slot} style={at(RECEIPT.photo)}>
        {/* 1-bit 도트 변환본(데이터 URL). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.dither} src={photo} alt="내가 올린 사진(영수증용 도트)" />
      </div>}
      <div className={styles.slot} style={at(indicators)}>
        {rows === null ? <p className={styles.rNote} role="status">그날의 지표를 찾고 있어요.</p>
          : rows.length === 0 ? <p className={styles.rNote}>이 날은 기록된 지표가 없어요.</p>
            : <ul className={styles.indicators} style={{ listStyle: 'none' }}>
              {rows.map(row => <li key={row.key} className={styles.indicator}>
                <div><span>{row.label}</span><b>{row.value}</b></div>
                <small>{row.basis} · 출처 {row.source}</small>
              </li>)}
            </ul>}
      </div>
      <p className={`${styles.slot} ${styles.thanks}`} style={at(RECEIPT.thanks)}>그날의 기록이 오늘의 1면이 됩니다.<br />서울경제 타임머신과 함께해 주셔서 감사합니다.</p>
      <p className={`${styles.slot} ${styles.seal}`} data-preview={preview || undefined} style={at(RECEIPT.seal)} aria-label={preview ? `영수증 수집가 Lv.${level} 예고` : `영수증 수집가 Lv.${level}`}>
        <span>★ 영수증 수집가 ★</span><b>Lv.{level}</b>
      </p>
      <div className={`${styles.slot} ${styles.bar}`} style={{ ...at(RECEIPT.barcode), backgroundImage: barcodeBackground(serial) }} aria-hidden="true" />
      <p className={`${styles.slot} ${styles.serial}`} style={at(RECEIPT.serial)} aria-hidden="true">{serial.replace('-', '')}</p>
    </div>
  </div>;
}
