'use client';

import type { ReadingItem } from './readingQueue';
import { useReadingRelay } from './ReadingRelay';
import { NextPaths } from './NextPaths';
import './readingQueue.css';

export function ReadingQueue({articleId,card}: {articleId:string;card:ReadingItem}) {
  const {append,stream,prepare,expanded} = useReadingRelay(articleId);
  return (
    <div className="rq">
      <NextPaths root prepare={prepare} expanded={expanded} card={card} articleId={articleId} open={append}/>
      {stream}
    </div>
  );
}
