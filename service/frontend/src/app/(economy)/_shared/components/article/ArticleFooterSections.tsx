'use client';

import Link from 'next/link';
import { categoryForDataLabel } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import type { ReadingItem } from './readingQueue';
import { useReadingRelay } from './ReadingRelay';
import { nextPaths } from './storyDesign';
import { NextPaths } from './NextPaths';
import './readingQueue.css';

export function ReadingQueue({lens,related,latest}: {lens:CmsLens;related:ReadingItem[];latest:ReadingItem[]}) {
  const category = categoryForDataLabel(lens.category);
  const paths = nextPaths(related);
  const {append,stream,prepare,expanded} = useReadingRelay(lens.id);
  return (
    <div className="rq">
      <NextPaths root prepare={prepare} expanded={expanded} paths={paths} latest={latest} articleId={lens.id} open={append}/>
      {category && <nav className="rq-tags" aria-label="기사 태그">
        <Link href={`/${category.slug}`}>#{category.label}</Link>
        {lens.subcategory && <Link href={`/${category.slug}?sub=${encodeURIComponent(lens.subcategory)}`}>#{lens.subcategory}</Link>}
      </nav>}
      {stream}
    </div>
  );
}
