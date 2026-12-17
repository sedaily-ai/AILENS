'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { Header } from '@/widgets/Header';
import { SearchOverlay } from '@/shared/ui/search/SearchOverlay';
import { buildHeaderTabs } from '@/shared/lib/headerTabs';
import { MemoryNav, memoryPageClass, memoryRootClass } from '@/features/news-feed';

/**
 * 서울경제 타임머신(나만의 1면 × 추억 영수증) 세 화면의 공통 틀 — 사이트 헤더 아래에 종이 바탕과 내비게이션을 둔다.
 * 색은 종이·잉크·구분선·인장 네 가지(PR #333 스펙 2.1)라 이 틀 안에서만 적용한다.
 */
export function MemoryShell({ current, children }: { current?: 'map' | 'maker' | 'collections' | 'drawer'; children: ReactNode }) {
  const [showSearch, setShowSearch] = useState(false);
  if (current === 'maker') return <div className={memoryRootClass}><main id="main-content" className={memoryPageClass}>{children}</main></div>;
  return (
    <div className="min-h-screen bg-white">
      <Header searchOpen={showSearch} onSearch={() => setShowSearch(open => !open)} tabs={buildHeaderTabs('timemachine')} frosted />
      <SearchOverlay open={showSearch} onClose={() => setShowSearch(false)} />
      <div className={memoryRootClass}>
        <main id="main-content" tabIndex={-1} className={memoryPageClass}>
          {/* 지도 화면('map')은 자체 내비를 가지므로 공통 내비는 나머지 세 화면에만 둔다. */}
          {current && current !== 'map' && <MemoryNav current={current} />}
          {children}
        </main>
      </div>
    </div>
  );
}
