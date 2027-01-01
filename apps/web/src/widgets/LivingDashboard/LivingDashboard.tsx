'use client';

import { takeLivingLive } from '@/shared/lib/cache/livingLive';
import { syncTheme } from '@/shared/ui/theme/theme';
import { useEffect, useRef, useState } from 'react';

export function LivingDashboard() {
  const host = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const container = host.current!;
    const controller = new AbortController();
    const stopThemeSync = syncTheme(container);
    const { signal } = controller;
    const root = container.shadowRoot ?? container.attachShadow({ mode: 'open' });
    const scope = window as Window & { __MYLENS_LIVE__?: unknown };
    // 화면 코드와 공개 자료는 동시에 가져온다. 계정 정보는 진입 후 별도 조회한다.
    Promise.all([
      takeLivingLive(signal),
      import('./dashboard.generated'),
      import('@/features/living-economy/cards/index.js'),
    ]).then(([live, dashboard]) => {
      if (signal.aborted) return;
      scope.__MYLENS_LIVE__ = live;
      dashboard.mountDashboard({ root, signal });
      setStatus('ready');
    }).catch(() => {
      if (signal.aborted) return;
      controller.abort();
      root.replaceChildren();
      delete scope.__MYLENS_LIVE__;
      setStatus('error');
    });
    return () => {
      stopThemeSync();
      controller.abort();
      delete scope.__MYLENS_LIVE__;
    };
  }, [attempt]);

  return (
    <div id="main-content" tabIndex={-1} className="min-h-[65vh] focus:not-focus-visible:outline-none focus-visible:-outline-offset-2">
      {status !== 'ready' && (
        <div className="px-5 pt-12 text-center">
          <h1 className="text-2xl font-bold">MY LENS 생활경제</h1>
          <p className="mt-3">오늘의 브리핑에서 대출 금리와 환율, 동네 기름값을 확인하고 경제 달력에서 주요 일정을 살펴보세요.</p>
          {status === 'loading' && <p role="status" className="mt-6 text-sm">생활경제 지표를 불러오는 중입니다.</p>}
        </div>
      )}
      {status === 'error' && (
        <div role="alert" className="py-16 text-center">
          <p>생활경제 자료를 불러오지 못했습니다.</p>
          <button className="mt-4 underline" onClick={() => {
            setStatus('loading');
            setAttempt(value => value + 1);
          }}>다시 시도</button>
        </div>
      )}
      <div key={attempt} ref={host} />
    </div>
  );
}
