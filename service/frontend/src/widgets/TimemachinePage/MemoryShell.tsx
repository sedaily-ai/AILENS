import type { ReactNode } from 'react';
import { MemoryNav, memoryPageClass, memoryRootClass } from '@/features/news-feed';

export function MemoryShell({
  current,
  children,
}: {
  current?: 'map' | 'maker' | 'collections' | 'vault';
  children: ReactNode;
}) {
  return (
    <div className={memoryRootClass}>
      <main id="main-content" tabIndex={-1} className={memoryPageClass}>
        {(current === 'collections' || current === 'vault') && <MemoryNav current={current} />}
        {children}
      </main>
    </div>
  );
}
