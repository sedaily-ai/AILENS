'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { buildHeaderTabs } from '@/shared/lib/headerTabs';
import { LIVING_HOME } from '@/shared/constants/living';
import { SearchOverlay } from '@/shared/ui/search/SearchOverlay';
import { Header } from './Header';

// 홈과 두 서비스 사이에서는 헤더를 유지한다. 기사 등 자체 헤더가 있는 화면은 제외한다.
export function ServiceHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [previousPath, setPreviousPath] = useState(path);
  if (previousPath !== path) {
    setPreviousPath(path);
    setOpen(false);
  }
  const living = path === LIVING_HOME || path === `${LIVING_HOME}/travel` || path === `${LIVING_HOME}/trends` || path.startsWith(`${LIVING_HOME}/indicators/`);
  const active = living ? 'mylens'
    : /^\/timemachine(?:\/|$)/.test(path) ? 'timemachine' : undefined;
  if (!active && path !== '/') return null;

  return (
    <>
      <Header tabs={buildHeaderTabs(active)} intro={path === '/'}
        searchOpen={open} onSearch={() => setOpen(!open)} />
      {path === '/' && (
        <p className="my-3 text-center text-sm font-medium tracking-tight">같은 기사를 읽기·인포그래픽·팟캐스트·영상으로.</p>
      )}
      <SearchOverlay open={open} onClose={() => setOpen(false)} />
    </>
  );
}
