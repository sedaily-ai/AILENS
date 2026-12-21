import { ArrowLeft, Archive, Users } from 'lucide-react';
import Link from 'next/link';
import { MEMORY_PATHS } from './data/memoryRoutes';
import styles from './memory.module.css';

type Current = 'maker' | 'collections' | 'vault';

/** 타임머신 하위 화면의 상단 내비게이션 — 컬렉션 · 내 보관함(메인 아래 구역). 브랜드를 누르면 타임머신 메인으로 돌아간다. */
export function MemoryNav({ current, date }: { current: Current | 'result'; date?: string }) {
  const items: Array<{ key: 'collections' | 'vault'; label: string; href: string }> = [
    { key: 'collections', label: '컬렉션', href: MEMORY_PATHS.collections },
    { key: 'vault', label: '내 보관함', href: MEMORY_PATHS.drawer },
  ];
  const icons = { collections: Users, vault: Archive };
  return (
    <nav className={styles.nav} aria-label="타임머신">
      <Link href={date ? MEMORY_PATHS.maker + '#year=' + date : MEMORY_PATHS.maker} aria-label="타임머신 메인으로" className={styles.cabinetBrand}>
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
