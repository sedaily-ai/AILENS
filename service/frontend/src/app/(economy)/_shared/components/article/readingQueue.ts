import { categoryForDataLabel, displayHeadline, lensPath } from '@ailens/domain';
import type { CmsLens, LensCard } from '@/shared/lib/api/cmsPostsApi';
import { kstDateTimeLabel } from '@/shared/lib/date/date';

export type ReadingItem = {
  id: string;
  href: string;
  title: string;
  category: string;
  label: string;
  date: string;
  photo: string | null;
};

function item(card: LensCard, topic?: string): ReadingItem {
  const category = categoryForDataLabel(card.category)?.label || card.category || '뉴스';
  return {
    id: card.id, href: lensPath(card), title: displayHeadline(card.headline),
    category, label: topic || card.subcategory || category,
    date: (kstDateTimeLabel(card.published_at) || card.date.replaceAll('-', '.')).slice(5),
    photo: card.photo_image_url?.trim() || null,
  };
}

// 같은 분류보다 실제 본문 용어가 제목에 나오는 글을 우선한다. 동순위는 CMS 최신순 그대로 둔다.
export function readingQueue(cards: LensCard[], current: Pick<CmsLens,'id'|'headline'|'category'|'subcategory'|'lenses'>, skip: string[], editorialTopics: readonly string[] = []) {
  const ids = new Set([current.id, ...skip]);
  const titles = new Set([displayHeadline(current.headline)]);
  const topics = new Set<string>(editorialTopics);
  for (const lens of current.lenses ?? []) {
    for (const {term} of lens.keywords ?? []) {
      const key = term.trim().replace(/\s*\([^)]*\)$/, '');
      if (key.length >= 2 && !/^\d+$/.test(key)) topics.add(key);
    }
  }
  const candidates = cards.filter(card => {
    const title = displayHeadline(card.headline);
    if (!title || ids.has(card.id) || titles.has(title)) return false;
    ids.add(card.id);
    titles.add(title);
    return true;
  });
  const keys = Array.from(topics);
  // 같은 주제라면 최신순을 유지하고, 명시한 주제 순서가 앞선 글을 우선한다.
  let priority = keys.length;
  let best: LensCard | undefined;
  for (const card of candidates) {
    const topic = keys.findIndex(term => card.headline.includes(term));
    if (topic >= 0 && topic < priority) {
      best = card;
      priority = topic;
      if (topic === 0) break;
    }
  }
  return best ? item(best,keys[priority]) : null;
}
