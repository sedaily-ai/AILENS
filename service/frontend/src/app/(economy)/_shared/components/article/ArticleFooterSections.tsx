'use client';

import type { ReadingItem } from './readingQueue';
import { useReadingRelay, type OnReading } from './ReadingRelay';
import { NextPaths } from './NextPaths';
import './readingQueue.css';

export function ReadingQueue({articleId,cards,onReading}: {articleId:string;cards:ReadingItem[];onReading?:OnReading}) {
  const {append,stream} = useReadingRelay(articleId,onReading);
  return (
    <div className="rq">
      <NextPaths root cards={cards} articleId={articleId} open={append}/>
      {stream}
    </div>
  );
}
