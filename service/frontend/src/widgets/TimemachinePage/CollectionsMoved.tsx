'use client';

import { useEffect } from 'react';
import { MEMORY_PATHS } from '@/features/news-feed';

/** 옛 컬렉션 주소. 글 주소(#issue/날짜/주제)는 서버가 볼 수 없어 브라우저에서 이어 붙여 '그때 그 시절'로 넘긴다. */
export function CollectionsMoved() {
  useEffect(() => {
    window.location.replace(window.location.hash ? MEMORY_PATHS.memories + window.location.hash : MEMORY_PATHS.collections);
  }, []);
  return <main id="main-content"><a href={MEMORY_PATHS.collections}>컬렉션 보러 가기</a></main>;
}
