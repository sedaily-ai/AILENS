'use client';

import { MemoryNav, MemoryResult, MemoryStreet, MyAlbum, TopicRoom } from '@/features/news-feed';
import { MemoryShell } from './MemoryShell';

/** 결과 화면 — 입력 화면이 넘긴 초안으로 1면과 영수증을 보여 준다. */
export function MemoryResultPage({ sharedDate }: { sharedDate?: string }) {
  return <MemoryShell current="maker"><MemoryResult sharedDate={sharedDate} /></MemoryShell>;
}

/** 내 보관함(마이페이지) — 담은 지면, 기억, 함께한 사람, 스탬프와 과자. */
export function MemoryMyPage() {
  return <MyAlbum />;
}

/** 주제의 방 — 주제 하나의 지면을 긴 스크롤로 넘겨 본다. */
export function TopicPage({ id }: { id: string }) {
  // 장면 주소(#scene)로 열면 이 자리로 스크롤된다. 헤더가 가려지지 않게 헤더까지 감싼다.
  return <div id="scene"><MemoryNav current="memories" /><TopicRoom id={id} /></div>;
}

/** 그날의 거리 — 2009.11.28 큐레이션 1날짜의 3D 거리. 탭 내비게이션 없이 몰입 화면으로 쓴다. */
export function StreetPage() {
  return <MemoryShell><MemoryStreet /></MemoryShell>;
}
