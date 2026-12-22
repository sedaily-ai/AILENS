import type { MouseEvent } from 'react';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { RelayPreview, type Prepare } from './RelayPreview';
import type { ReadingItem } from './readingQueue';

export function NextPaths({card,open,articleId,prepare,expanded,root=false}: {
  card: ReadingItem | null;
  open: (event: MouseEvent<HTMLAnchorElement>, item: ReadingItem) => void;
  articleId: string;
  prepare: Prepare;
  expanded: string;
  root?: boolean;
}) {
  if (!card || card.id === expanded) return null;
  return (
    <section id={root ? 'letter-map' : undefined} className="lens-paths" aria-label="이어서 읽기">
      <h2>이어서 읽기</h2>
      <RelayPreview key={card.id} card={card} prepare={prepare} open={(event,item) => {
        open(event,item);
        trackEvent('article_recommendation_click', {
          article_id:articleId, to_article_id:item.id, category:item.category, section:'paths',
        });
      }}/>
    </section>
  );
}
