import type { ReactNode } from 'react';
import { MemoryNav, memoryPageClass, memoryRootClass } from '@/features/news-feed';

export function MemoryShell({
  current,
  children,
}: {
  current?: 'map' | 'maker' | 'collections' | 'drawer';
  children: ReactNode;
}) {
  return (
    <div className={memoryRootClass}>
      <main id="main-content" tabIndex={-1} className={memoryPageClass}>
        {(current === 'drawer' || current === 'collections') && <MemoryNav current={current} />}
        {children}
      </main>
    </div>
  );
}
