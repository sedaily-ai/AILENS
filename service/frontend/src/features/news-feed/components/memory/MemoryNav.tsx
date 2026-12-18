import { ArrowLeft, Archive, Users, Newspaper } from 'lucide-react';
import Link from 'next/link';
import { MEMORY_PATHS } from './data/memoryRoutes';
import styles from './memory.module.css';

type Current = 'maker' | 'collections' | 'drawer';

/** 타임머신 세 화면의 상단 내비게이션 — 서울경제 연표 · 사람들의 컬렉션 · 내 서랍(스펙 3.3). */
export function MemoryNav({ current, date }: { current: Current | 'result'; date?: string }) {
  const items: Array<{ key: Current; label: string; href: string }> = [
    { key: 'maker', label: '서울경제 연표', href: date ? MEMORY_PATHS.maker + '#year=' + date : MEMORY_PATHS.maker },
    { key: 'collections', label: '컬렉션', href: MEMORY_PATHS.collections },
    { key: 'drawer', label: '내 아카이브', href: MEMORY_PATHS.drawer },
  ];
  const icons = { maker: Newspaper, collections: Users, drawer: Archive };
  return (
    <nav className={styles.nav} aria-label="타임머신">
      <Link href="/" aria-label="렌즈 홈으로" className={styles.cabinetBrand}>
        <ArrowLeft size={18} />
        서울경제 <small>타임머신</small>
      </Link>
      {items.map((item) => {
        const Icon = icons[item.key];
        return (
          <Link
            key={item.key}
            href={item.href}
            prefetch={false}
            className={styles.navLink}
            aria-current={item.key === current ? 'page' : undefined}
          >
            <Icon size={20} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
