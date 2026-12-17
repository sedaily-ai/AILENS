'use client';

import { SnackShop } from './SnackShop';
import field from './IssueDate.module.css';
import { StreetPost } from './StreetPost';
import { FRONT_PAGE_RULES, weekdayOf } from '../birthday/lib/birthdayFrontPage';
import type { ArticlesState, MemoryArticle } from './lib/dayArticles';
import styles from './memory.module.css';

const koDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
};

/**
 * 서울경제 특별판 1면 — 제호, 발행일, 내 사진과 내 헤드라인, 그날 실제 서울경제 톱기사 3건(하단 3단 칼럼).
 * 기사가 없거나 못 불러오면 지어내지 않고 안내만 한다. 사진이 없으면 빈 프레임.
 */
export function MemoryFrontPage({
  date,
  headline,
  subline,
  photo,
  edit,
  focusDate,
  articles,
  onOpenArticle,
  onPickDate,
}: {
  focusDate?: () => void;
  edit?: () => void;
  date: string;
  headline: string;
  subline?: string;
  photo: string | null;
  articles: ArticlesState;
  onOpenArticle: (article: MemoryArticle) => void;
  onPickDate: (date: string) => void;
}) {
  return (
    <article className={styles.front} aria-label={`${koDate(date)} 서울경제 특별판 1면`}>
      <div className={styles.frontTop}>
        <p className={`${styles.frontBox} ${styles.frontBoxLeft}`}>창간 {koDate(FRONT_PAGE_RULES.founded)}</p>
        <h2 className={styles.masthead}>서울경제</h2>
        <p className={styles.frontBox}>
          {edit ? (
            <button type="button" onClick={edit}>
              사진·제목 편집
            </button>
          ) : (
            '나만의 특별판'
          )}
        </p>
      </div>
      <p className={styles.frontDate}>
        {koDate(date)} {weekdayOf(date)}요일
        {focusDate && (
          <button className={field.jump} type="button" onClick={focusDate}>
            날짜 변경
          </button>
        )}
      </p>
      <div className={styles.frontRule} />
      <h3 className={styles.headline}>{headline}</h3>
      {subline && <p className={styles.subline}>— {subline} —</p>}
      <figure className={styles.photo}>
        {/* 변환된 데이터 URL이라 next/image가 필요 없다. */}
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt={photo === '/retro-friends.png' ? '친구들의 AI 예시 사진' : '내가 올린 사진(신문용 하프톤)'}
          />
        ) : (
          <p className={styles.photoEmpty}>사진 없이 만든 1면이에요</p>
        )}
        {edit && (
          <button type="button" className={styles.photoEdit} onClick={edit}>
            {photo === '/retro-friends.png' ? 'AI 예시 · 내 사진 선택' : photo ? '사진 바꾸기' : '사진 선택'}
          </button>
        )}
      </figure>
      {edit && <StreetPost date={date} articles={articles} />}
      {edit && <SnackShop />}
      <Columns articles={articles} onOpenArticle={onOpenArticle} onPickDate={onPickDate} />
    </article>
  );
}

function Columns({
  articles,
  onOpenArticle,
  onPickDate,
}: {
  articles: ArticlesState;
  onOpenArticle: (article: MemoryArticle) => void;
  onPickDate: (date: string) => void;
}) {
  if (articles.status === 'loading')
    return (
      <p className={styles.skeleton} role="status">
        그날 서울경제 기사를 찾고 있어요.
      </p>
    );
  if (articles.status === 'error')
    return (
      <p className={styles.frontNotice} role="status">
        그날 기사를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
      </p>
    );
  if (articles.status === 'empty') {
    return (
      <div className={styles.frontNotice} role="status">
        <p>그날 지면 아카이브가 비어 있어요.</p>
        {articles.suggestions.length > 0 && (
          <>
            <p>가까운 평일의 1면은 있을 수 있어요.</p>
            <div className={styles.chips}>
              {articles.suggestions.map((day) => (
                <button key={day} type="button" className={styles.chip} onClick={() => onPickDate(day)}>
                  {koDate(day)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }
  return (
    <>
      <div className={styles.columns}>
        {articles.articles.map((article) => (
          <section key={article.id} className={styles.column}>
            <h3>{article.title}</h3>
            <p>{article.summary}</p>
            <button type="button" className={styles.more} onClick={() => onOpenArticle(article)}>
              기사 전문 보기 →
            </button>
          </section>
        ))}
      </div>
      {articles.substitutedFor && (
        <p className={styles.skeleton}>이 날은 지면이 없어 {koDate(articles.substitutedFor)} 기사를 실었어요.</p>
      )}
    </>
  );
}
