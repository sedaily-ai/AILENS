import Link from 'next/link';
import { MemoryNav } from '@/features/news-feed/components/memory/MemoryNav';
import { MEMORY_PATHS } from '@/features/news-feed/components/memory/data/memoryRoutes';
import s from './cards.module.css';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>
    <MemoryNav current="memories" />
    <main id="main-content" className={s.page}>
      {children}
      <aside>
        <Link href={MEMORY_PATHS.cards}>주제별 카드 찾기</Link>
        <Link href="/about">서울경제신문 소개</Link>
        <Link href="/contact">오류 제보·정정 문의</Link>
      </aside>
    </main>
  </>;
}
