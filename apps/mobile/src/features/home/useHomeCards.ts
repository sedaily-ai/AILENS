import { useEffect, useState } from 'react';
import { SITE } from './homeCards';

export function useHomeCards<T>(path: string, select: (feed: unknown) => T[], refreshKey: unknown) {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetch(SITE + path, { signal: controller.signal, credentials: 'omit' })
      .then(response => response.ok ? response.json() : null)
      .then(feed => {
        if (feed && !controller.signal.aborted) setItems(select(feed));
      })
      .catch(() => { /* 부가 피드에 실패해도 기존 카드와 기사 목록을 유지한다. */ })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [path, select, refreshKey]);
  return items;
}
