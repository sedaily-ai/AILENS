import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { MEMORY_PATHS } from './data/memoryRoutes';
import styles from './memoryNav.module.css';

const tabs = [
  ['maker', '타임머신', MEMORY_PATHS.maker],
  ['memories', '그때 그 시절', MEMORY_PATHS.memories],
  ['vault', '내 보관함', MEMORY_PATHS.drawer],
] as const;

type Current = typeof tabs[number][0];

/** 타임머신의 모든 화면이 함께 쓰는 헤더. 화면마다 따로 만들지 않는다(사진을 크게 보는 창은 제외). */
export function MemoryNav({ current }: { current: Current }) {
  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/" aria-label="서울경제 AI LENS 홈">
        <ArrowLeft size={17} aria-hidden="true" />서울경제 <small>타임머신</small>
      </Link>
      <nav aria-label="타임머신 메뉴">
        {tabs.map(([key, name, href]) => (
          <Link key={key} href={href} prefetch={false}
            aria-current={key === current ? 'page' : undefined}>{name}</Link>
        ))}
      </nav>
    </header>
  );
}
