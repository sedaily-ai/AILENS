'use client';

import { useLinkStatus } from 'next/link';

// 다음 화면이 준비될 때까지 현재 기사를 유지한다. 빠른 전환에는 표시가 깜빡이지 않는다.
export function ArticlePending() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" aria-label="기사 여는 중" className="article-pending" /> : null;
}
