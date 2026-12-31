'use client';

import type { ReadingItem } from './readingQueue';
import { useReadingRelay, type OnReading } from './ReadingRelay';
import { NextPaths } from './NextPaths';
import './readingQueue.css';

export function ReadingQueue({articleId,card,onReading}: {articleId:string;card:ReadingItem;onReading?:OnReading}) {
  const {append,stream,prepare,expanded} = useReadingRelay(articleId,onReading);
  return (
    <div className="rq">
      <NextPaths root prepare={prepare} expanded={expanded} card={card} articleId={articleId} open={append}/>
      {stream}
    </div>
  );
}
