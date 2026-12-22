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
  const category = categoryForDataLabel(current.category)?.label || current.category;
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
  const matched = keys.map(() => [] as LensCard[]);
  const sameSection: LensCard[] = [];
  const sameCategory: LensCard[] = [];
  for (const card of candidates) {
    const topic = keys.findIndex(term => card.headline.includes(term));
    if (topic >= 0) {
      if (matched[topic].length < 4) matched[topic].push(card);
    } else if (category && (categoryForDataLabel(card.category)?.label || card.category) === category) {
      const group = current.subcategory && current.subcategory === card.subcategory ? sameSection : sameCategory;
      if (group.length < 4) group.push(card);
    }
  }
  const related = matched.flatMap((group, i) => group.map(card => item(card, keys[i]))).slice(0, 4);
  for (const card of [...sameSection, ...sameCategory]) {
    if (related.length >= 4) break;
    related.push(item(card));
  }
  // 전체는 발행순 12건. 상위 12건이 한 분야에 몰려도 다른 분야별 최신 4건까지 탐색할 수 있다.
  const taken = new Set(related.map(card => card.id));
  const latest: ReadingItem[] = [];
  const counts = new Map<string, number>();
  for (const card of candidates.slice(0, 100)) {
    if (taken.has(card.id)) continue;
    const label = categoryForDataLabel(card.category)?.label || card.category || '뉴스';
    const seen = counts.get(label) ?? 0;
    if (latest.length >= 12 && (seen >= 4 || !categoryForDataLabel(card.category))) continue;
    latest.push(item(card));
    counts.set(label, seen + 1);
  }
  return {related, latest};
}
