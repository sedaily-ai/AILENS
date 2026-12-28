import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { MEMORY_PATHS } from './data/memoryRoutes';
import styles from './memoryNav.module.css';

const tabs = [
  ['maker', '날짜 찾기', MEMORY_PATHS.maker],
  ['memories', '그때 그 시절', MEMORY_PATHS.memories],
  ['collections', '컬렉션', MEMORY_PATHS.collections],
  ['vault', '내 보관함', MEMORY_PATHS.drawer],
] as const;

type Current = typeof tabs[number][0];

export function MemoryNav({ current }: { current: Current }) {
  return (
    <header className={styles.header} data-dark={current === 'vault' || undefined}>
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
