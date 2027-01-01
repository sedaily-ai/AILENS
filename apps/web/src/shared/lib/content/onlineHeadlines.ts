import type { Article } from '@/shared/lib/api/timelineApi';

export type OnlineHeadline = { title: string; url: string; category: string };

export function onlineHeadlines(rows: Article[], day: string): OnlineHeadline[] {
  const selected: OnlineHeadline[] = [];
  const ids = new Set<string>();
  const titles = new Set<string>();
  const categories = new Set<string>();
  const candidates = rows.flatMap(row => {
    if (!row.published_at?.startsWith(day + 'T') || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
    const title = row.title?.trim();
    const category = row.category?.replace('_', '·');
    if (!title || !category || /^(오피니언|연예|스포츠|피플)$/.test(category) || /AI 프리즘|^기업 공시|^\[(포토|인사|부고)/.test(title)) return [];
    try {
      const url = new URL(row.original_link);
      if (url.protocol !== 'https:' || !/^(www\.|signal\.)?sedaily\.com$/.test(url.host) ||
          url.username || url.password || !/^\/article\/\d+$/.test(url.pathname)) return [];
      return [{ title, category, url: url.origin + url.pathname, id: url.pathname }];
    } catch { return []; }
  });
  const priority = (category: string) => ['경제', '금융', '증권', '산업', '부동산', 'IT·과학', '국제'].includes(category) ? 0 : 1;
  candidates.sort((a, b) => priority(a.category) - priority(b.category));
  // 먼저 분야를 분산하고, 기사가 적은 날에만 같은 분야에서 추가로 고른다.
  for (const diverse of [true, false]) {
    for (const row of candidates) {
      const key = row.title.replace(/\[[^\]]*\]|[^가-힣a-zA-Z0-9]/g, '').slice(0, 14);
      if (!key || ids.has(row.id) || titles.has(key) || (diverse && categories.has(row.category))) continue;
      selected.push({ title: row.title, category: row.category, url: row.url });
      ids.add(row.id);
      titles.add(key);
      categories.add(row.category);
      if (selected.length === 4) return selected;
    }
  }
  return selected;
}
