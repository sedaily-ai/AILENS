import Link from 'next/link';
import { MEMORY_PATHS } from './data/memoryRoutes';
import styles from './memory.module.css';

type Current = 'map' | 'maker' | 'collections' | 'drawer';

/** 타임머신 세 화면의 상단 내비게이션 — 나만의 1면 만들기 · 사람들의 컬렉션 · 내 서랍(스펙 3.3). */
export function MemoryNav({ current }: { current: Current }) {
  const items: Array<{ key: Current; label: string; href: string }> = [
    { key: 'map', label: '추억 지도', href: MEMORY_PATHS.maker },
    { key: 'maker', label: '영수증 뽑기', href: MEMORY_PATHS.maker + '#printer' },
    { key: 'collections', label: '사람들의 컬렉션', href: MEMORY_PATHS.collections },
    { key: 'drawer', label: '내 서랍', href: MEMORY_PATHS.drawer },
  ];
  return <nav className={styles.nav} aria-label="타임머신">
    {items.map(item => <Link key={item.key} href={item.href} prefetch={false} className={styles.navLink} aria-current={item.key === current ? 'page' : undefined}>{item.label}</Link>)}
  </nav>;
}
