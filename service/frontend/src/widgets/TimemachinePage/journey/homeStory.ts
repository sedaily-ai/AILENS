import type { DayStory } from '@/features/news-feed';
import { curations } from '@/features/news-feed/components/memory/data/curations';
import { seriesCounts } from '@/features/news-feed/components/memory/data/seriesCounts';
import { coverStyle } from '@/features/news-feed/components/memory/lib/coverStyle';

/** 홈에 올릴 '그 시절 이야기'. popular(많이 읽힌 이야기 id)가 없거나 모르는 값이면 날짜 순서대로 돌아가며 한 편씩 보여 준다. */
export function homeStory(today: string, popular: string | null): DayStory {
  const hit = curations.find((item) => item.id === popular);
  const item = hit ?? curations[Math.floor(Date.parse(today) / 86400000) % curations.length];
  return { id: item.id, title: item.title, href: `/timemachine/topic/${item.id}`, count: seriesCounts[item.id], cover: coverStyle(item), popular: Boolean(hit) };
}
