import { useEffect, type RefObject } from 'react';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import type { Issue } from '../data/issueCatalog';

export function issueEvent(name: 'tm_issue_open' | 'tm_next_click' | 'tm_story_read' | 'tm_collection_view' | 'tm_collection_complete', issue: Issue, position: number) {
  trackEvent(name, {
    collection_id: issue.date,
    story_id: issue.stories[position]?.topic ?? 'cover',
    position: position + 1,
  });
}

// 저장하는 키는 발행된 컬렉션과 그 안의 글만 가리킨다. 개인 다이얼 날짜는 다루지 않는다.
const fallback = new Set<string>();
function readOnce(issue: Issue, position: number) {
  const keys = issue.stories.map(s => 'tm-read/' + issue.date + '/' + s.topic);
  const key = keys[position];
  if (!key) return;
  const seen = (k: string) => {
    try { return sessionStorage.getItem(k) === '1'; } catch { return fallback.has(k); }
  };
  if (seen(key)) return;
  try { sessionStorage.setItem(key, '1'); } catch { fallback.add(key); }
  issueEvent('tm_story_read', issue, position);
  if (keys.every(seen)) issueEvent('tm_collection_complete', issue, position);
}

export function useIssueReading(root: RefObject<HTMLElement | null>, issue: Issue, position: number) {
  useEffect(() => {
    const cover = position < 0;
    const content = root.current?.querySelector<HTMLElement>('[data-reading]');
    if (!content) return;
    const end = content.querySelector('[data-last]');
    let elapsed = 0;
    let reached = false;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(now - last, 300);
      last = now;
      const rect = content.getBoundingClientRect();
      const visible = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
      if (document.hidden || root.current?.querySelector('dialog[open]') || visible <= 0 ||
          (cover && visible < rect.height / 2)) {
        if (cover) elapsed = 0;
        return;
      }
      elapsed += delta;
      if (end) {
        const box = end.getBoundingClientRect();
        if (box.top < innerHeight && box.bottom > 0) reached = true;
      }
      if (cover ? elapsed >= 1000 : elapsed >= 10000 && reached) {
        window.clearInterval(timer);
        if (cover) issueEvent('tm_collection_view', issue, -1);
        else readOnce(issue, position);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [root, issue, position]);
}
