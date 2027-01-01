import { useEffect, type RefObject } from 'react';
import { trackEvent } from './trackEvent';

/** 투표가 절반 넘게 화면에 들어오면 '보임'을 한 번 기록한다. 같은 화면에서 위아래로 오가도 다시 세지 않는다. */
export function usePollView(box: RefObject<HTMLElement | null>, slug: string, place: 'home' | 'article') {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timer = 0;
    // 처음부터 화면에 보이는 투표는 방문 통계 스크립트보다 먼저 잡힌다. 준비될 때까지 최대 10초 기다린다.
    const send = (tries: number) => {
      if (typeof window.gtag === 'function') trackEvent('poll_view', { post: slug, place });
      else if (tries) timer = window.setTimeout(() => send(tries - 1), 500);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      send(20);
    }, { threshold: 0.5 });
    observer.observe(el);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [box, slug, place]);
}
