'use client';

import { TopicContext, type DashboardData } from './TopicContext';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { takeLivingLive } from '@/shared/lib/cache/livingLive';
import { syncTheme } from '@/shared/ui/theme/theme';
import { useEffect, useRef, useState } from 'react';
import styles from './loading.module.css';

export function LivingDashboard({ children, summary }: { children?: React.ReactNode; summary?: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [data,setData] = useState<DashboardData>({metrics:[]});
  const router = useRouter();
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
      dashboard.mountDashboard({ root, signal, onMetrics:(metrics,conditions)=>setData({metrics,conditions}) });
      root.querySelectorAll<HTMLAnchorElement>('a[data-trends], a[href="/mylens/travel"]').forEach(link => {
        link.addEventListener('click', event => {
          if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
          event.preventDefault();
          router.push(link.pathname + link.hash);
        }, { signal });
      });
      setSlot(root.getElementById('personalHome'));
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
  }, [attempt, router]);

  const focus = slot?.parentElement?.querySelector<HTMLElement>('#topicFocus');
  return (
    <div id="main-content" tabIndex={-1} className="min-h-[65vh] focus:not-focus-visible:outline-none focus-visible:-outline-offset-2">
      {status === 'loading' && (
        <div className={styles.pending} role="status">
          <span className="sr-only">MY LENS를 불러오는 중입니다.</span>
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
      {slot && focus && children && createPortal(<TopicContext.Provider value={{slot:focus,...data}}>{children}</TopicContext.Provider>, slot)}
      {/* 공개 지표는 서버 HTML에 유지하고 대시보드의 하단 슬롯이 준비되면 표시한다. */}
      <div key={attempt} ref={host} className={status === 'loading' ? styles.preparing : undefined}>
        {summary && <div slot="public-summary">{summary}</div>}
      </div>
    </div>
  );
}
