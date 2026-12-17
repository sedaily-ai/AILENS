import type { Ref } from 'react';
import { FrontLayer, ReceiptLayer } from './TemplateLayers';
import { TemplateStage } from './TemplateStage';
import type { ArticlesState } from './lib/dayArticles';
import type { IndicatorRow } from './lib/indicators';
import type { Visibility } from './lib/memoryModel';
import styles from './templateStage.module.css';

/** 화면 한 장(1면 + 영수증)을 그리는 데 필요한 값 — 화면과 내보내기 이미지가 같은 값으로 같은 컴포넌트를 쓴다. */
export interface SheetData {
  date: string; headline: string; serial: string; createdAt: string; visibility: Visibility; level: number; preview: boolean;
  newsPhoto: string | null; receiptPhoto: string | null; articles: ArticlesState; rows: IndicatorRow[] | null;
}

export const STORY_SIZE = { width: 1080, height: 1920 } as const;
/** 인스타 스토리 위·아래 UI가 가리는 영역(px). 핵심 요소는 이 안쪽에 둔다. */
export const STORY_SAFE = 250;
const noop = () => undefined;

/**
 * 9:16 인스타 스토리(1080×1920) — 종이 바탕 위에 1면, 아래에 그날 기사 3건과 살짝 기울인 영수증(스펙 §2.5-6).
 * 화면 밖에 원본 크기로 올려 두고 html-to-image로 캡처한다(반응형 축소 글자가 흐려지지 않게).
 */
export function StoryCanvas({ data, nodeRef }: { data: SheetData; nodeRef: Ref<HTMLDivElement> }) {
  const titles = data.articles.status === 'ok' ? data.articles.articles : [];
  return <div ref={nodeRef} className={styles.story} style={{ width: STORY_SIZE.width, height: STORY_SIZE.height }}>
    <div className={styles.storyFront}>
      <TemplateStage region="front" fixedScale={1.25}>
        <FrontLayer date={data.date} headline={data.headline} photo={data.newsPhoto} articles={data.articles} onOpenArticle={noop} />
      </TemplateStage>
    </div>
    <div className={styles.storyArticles}>
      <h2>그날의 서울경제</h2>
      {titles.length === 0
        ? <p>{data.articles.status === 'loading' ? '기사를 찾고 있어요.' : '그날 지면 아카이브가 비어 있어요.'}</p>
        : <ol>{titles.map(article => <li key={article.id}>{article.title}</li>)}</ol>}
      <p className={styles.storyFoot}>서울경제 타임머신 · ailens.sedaily.ai/timemachine</p>
    </div>
    <div className={styles.storyReceipt}>
      <TemplateStage region="receipt" fixedScale={0.86}>
        <ReceiptLayer date={data.date} serial={data.serial} createdAt={data.createdAt} visibility={data.visibility} photo={data.receiptPhoto}
          rows={data.rows} level={data.level} preview={data.preview} />
      </TemplateStage>
    </div>
  </div>;
}
