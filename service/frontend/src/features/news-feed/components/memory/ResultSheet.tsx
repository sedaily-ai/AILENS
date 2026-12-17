import { FRONT_PAGE_RULES, weekdayOf } from '../birthday/lib/birthdayFrontPage';
import { barcodeBackground } from '../birthday/lib/dayReceipt';
import type { ArticlesState, MemoryArticle } from './lib/dayArticles';
import type { IndicatorRow } from './lib/indicators';
import { anonymousHandle, type Visibility } from './lib/memoryModel';
import { STREET_TOTAL } from './street/streetModel';
import styles from './memoryResultSheet.module.css';

const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

interface Props {
  date: string; headline: string; subline?: string; newsPhoto: string | null; receiptPhoto: string | null;
  articles: ArticlesState; rows: IndicatorRow[] | null; serial: string; createdAt: string; visibility: Visibility;
  level: number; preview: boolean; printing: boolean; /** 그날의 거리에서 찍은 현장 스탬프 수(0이면 표시하지 않는다). */ streetCount?: number;
  onOpenArticle: (article: MemoryArticle) => void; onPickDate: (date: string) => void;
}

/** 결과 화면의 1면 + 영수증 — 이미지 템플릿 없이 HTML/CSS로 직접 그린다(시안: 레트로 뉴스 결과 확인). 넓으면 가로, 좁으면 세로로 쌓인다. */
export function ResultSheet(props: Props) {
  return <div className={styles.sheet}>
    <FrontPage {...props} />
    <Receipt {...props} />
  </div>;
}

function FrontPage({ date, headline, subline, newsPhoto, articles, streetCount = 0, onOpenArticle, onPickDate }: Props) {
  return <article className={styles.front} aria-label={`${koDate(date)} 서울경제 특별판 1면`}>
    <header className={styles.top}>
      <p className={styles.box}><span>창간 {koDate(FRONT_PAGE_RULES.founded)}</span><i /><span>나만의 특별판</span></p>
      <h2 className={styles.masthead}>서울경제</h2>
      <p className={styles.box}><span>값 0원</span><i /><span>내 기억 한 부</span></p>
    </header>
    <p className={styles.date}>{koDate(date)} {weekdayOf(date)}요일</p>
    {streetCount >= STREET_TOTAL && <p className={styles.fieldBadge}>★ 현장 탐험 스탬프 {streetCount}/{STREET_TOTAL} ★</p>}
    <div className={styles.rule} />
    <h3 className={styles.headline}>{headline}</h3>
    {subline && <p className={styles.subline}>— {subline} —</p>}
    <figure className={styles.photo} data-empty={!newsPhoto || undefined}>
      {/* 변환된 데이터 URL이라 next/image가 필요 없다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {newsPhoto ? <img src={newsPhoto} alt="내가 올린 사진(신문용 하프톤)" /> : <figcaption>사진 없이 만든 1면이에요</figcaption>}
    </figure>
    <Columns articles={articles} onOpenArticle={onOpenArticle} onPickDate={onPickDate} />
  </article>;
}

function Columns({ articles, onOpenArticle, onPickDate }: Pick<Props, 'articles' | 'onOpenArticle' | 'onPickDate'>) {
  if (articles.status === 'loading') return <p className={styles.notice} role="status">그날 서울경제 기사를 찾고 있어요.</p>;
  if (articles.status === 'error') return <p className={styles.notice} role="status">그날 기사를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>;
  if (articles.status === 'empty') {
    return <div className={styles.notice} role="status">
      <p>그날 지면 아카이브가 비어 있어요.</p>
      {articles.suggestions.length > 0 && <p>가까운 평일의 1면은 있을 수 있어요.</p>}
      <div className={styles.suggest}>{articles.suggestions.map(day => <button key={day} type="button" onClick={() => onPickDate(day)}>{koDate(day)}</button>)}</div>
    </div>;
  }
  return <>
    <div className={styles.columns}>
      {articles.articles.map(article => <section key={article.id} className={styles.column}>
        <h3>{article.title}</h3>
        <p>{article.summary}</p>
        <button type="button" onClick={() => onOpenArticle(article)}>기사 전문 보기 →</button>
      </section>)}
    </div>
    {articles.substitutedFor && <p className={styles.notice}>이 날은 지면이 없어 {koDate(articles.substitutedFor)} 기사를 실었어요.</p>}
  </>;
}

function Receipt({ date, serial, createdAt, visibility, receiptPhoto, rows, level, preview, printing, streetCount = 0 }: Props) {
  const time = new Date(Date.parse(createdAt) + 9 * 3_600_000).toISOString().slice(11, 19);
  return <div className={styles.receiptCol}>
    <article className={styles.receipt} data-printing={printing || undefined} aria-label="추억 영수증">
      <h2 className={styles.rTitle}>서울경제 뉴스 발행 영수증</h2>
      <p className={styles.rEn}>SEOUL ECONOMY NEWS RECEIPT</p>
      <hr />
      <dl className={styles.meta}>
        <div><dt>발행일</dt><dd>{date} {time}</dd></div>
        <div><dt>추억 번호</dt><dd>{serial}</dd></div>
        <div><dt>기록자</dt><dd>{visibility === 'public' ? `익명 ${anonymousHandle(serial)}` : '나만 보기'}</dd></div>
      </dl>
      {receiptPhoto && <>
        <hr />
        {/* 1-bit 도트 변환본(데이터 URL). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.rPhoto} src={receiptPhoto} alt="내가 올린 사진(영수증용 도트)" />
      </>}
      <hr />
      {rows === null ? <p className={styles.rNote} role="status">그날의 지표를 찾고 있어요.</p>
        : rows.length === 0 ? <p className={styles.rNote}>이 날은 기록된 지표가 없어요.</p>
          : <ul className={styles.items}>
            {rows.map(row => <li key={row.key}>
              <div><span>{row.label}</span><i aria-hidden="true" /><b>{row.value}</b></div>
              <small>{row.basis} · 출처 {row.source}</small>
            </li>)}
          </ul>}
      <hr />
      <p className={styles.thanks}>그날의 기록이 오늘의 1면이 됩니다.<br />서울경제 타임머신과 함께해 주셔서 감사합니다.</p>
      <p className={styles.seal} data-preview={preview || undefined} aria-label={preview ? `영수증 수집가 Lv.${level} 예고` : `영수증 수집가 Lv.${level}`}>
        <span>★ 영수증 수집가 ★</span>
        <b>Lv.{level}</b>
      </p>
      {streetCount > 0 && <p className={styles.streetBadge} data-full={streetCount >= STREET_TOTAL || undefined}>현장 탐험 스탬프 {streetCount}/{STREET_TOTAL}</p>}
      <div className={styles.barcode} style={{ backgroundImage: barcodeBackground(serial) }} aria-hidden="true" />
      <p className={styles.serial} aria-hidden="true">{serial.replace('-', '')}</p>
    </article>
  </div>;
}
