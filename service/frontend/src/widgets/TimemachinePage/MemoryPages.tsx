'use client';

import { MemoryCollections, MemoryDrawer, MemoryResult } from '@/features/news-feed';
import { MemoryShell } from './MemoryShell';

/** 결과 화면 — 입력 화면이 넘긴 초안으로 1면과 영수증을 보여 준다. */
export function MemoryResultPage() {
  return <MemoryShell current="maker"><MemoryResult /></MemoryShell>;
}

/** 사람들의 컬렉션 — 시드 컬렉션(서울경제 큐레이션)의 덱 그리드. */
export function MemoryCollectionsPage() {
  return <MemoryShell current="collections"><MemoryCollections /></MemoryShell>;
}

/** 내 서랍 — 저장한 기록과 수집가 레벨. */
export function MemoryDrawerPage() {
  return <MemoryShell current="drawer"><MemoryDrawer /></MemoryShell>;
}
