'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useDrawer } from '@/features/news-feed';

// 타임머신에서 담은 지면(이 기기 저장) — 나의 LENS와 내 시간 보관함을 잇는 입구.
export function TimeVaultCard() {
  const { items } = useDrawer();
  const pages = items.filter(item => item.original).length;
  const memories = items.length - pages;
  const latest = items[0]?.date;
  return (
    <Link href={items.length ? '/timemachine/my' : '/timemachine'} className="ml-vault">
      <span className="ml-vault-kicker">내 시간 보관함</span>
      {items.length ? <>
        <strong>지면 {pages}장 · 기억 {memories}개</strong>
        {latest && <span className="ml-vault-sub">최근에 담은 날 {latest.replaceAll('-', '.')}</span>}
      </> : <>
        <strong>태어난 날의 신문부터 담아 보세요</strong>
        <span className="ml-vault-sub">날짜를 고르면 그날의 서울경제 1면이 펼쳐져요</span>
      </>}
      <ArrowUpRight size={16} aria-hidden className="ml-vault-arrow" />
    </Link>
  );
}
