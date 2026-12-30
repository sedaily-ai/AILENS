import type { ReactNode } from 'react';
import { MemoryNav, memoryPageClass, memoryRootClass } from '@/features/news-feed';

export function MemoryShell({
  current,
  children,
}: {
  current?: 'maker';
  children: ReactNode;
}) {
  return (
    <div className={memoryRootClass}>
      {current && <MemoryNav current={current} />}
      <main id="main-content" tabIndex={-1} className={memoryPageClass}>
        {children}
      </main>
    </div>
  );
}
