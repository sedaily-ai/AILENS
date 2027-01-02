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

// 한 단어만 겹쳐도 연결될 수 있으므로 부사와 기사에 흔한 표현은 제목 매칭에서 뺀다.
const genericWords = new Set([
  '엇갈린', '엇갈려', '엇갈렸다', '가능성', '전망치', '가운데', '대통령', '전문가', '내년부터', '올해부터', '본격화', '사상최대',
  '이렇게', '어떻게', '오히려', '하지만', '여전히', '어느새', '갑자기', '결국은', '그러나',
  '그동안', '최근에', '지난해', '올해는', '내년엔', '이르면', '빠르면', '때문에', '어디까지',
]);

// 숫자를 제거한 뒤 남는 단위와 조사(예: 7년으로)는 주제가 아니다.
const unitOnly = /^(?:년|개월|월|일|시간|분|조원|억원|만원|명|건|배|개)(?:에서|으로|부터|까지|보다|만에|동안|가량|이상|이하|중에|마다|에도|이나)$/;

function isTopic(word: string) {
  return word.length >= 2 && !/^\d+$/.test(word) && !genericWords.has(word)
    && !unitOnly.test(word) && !/(?:했지만|했는데|하면서|했다가|했다고|합니다|했습니다|됐다|했다|한다|된다)$/.test(word);
}

function titleTerms(headline: string) {
  return new Set((displayHeadline(headline).match(/[가-힣A-Za-z]{3,}/g) ?? [])
    .map(word => word.replace(/^([가-힣]{3,}?)(?:에서는|에서도|으로는|에서|으로|부터|까지|보다|에는|에도|은|는|이|가|을|를|의|에|와|과)$/, '$1'))
    .filter(isTopic));
}

function section(category?: string | null) {
  return categoryForDataLabel(category)?.label || category;
}

// 같은 분류보다 실제 본문 용어가 제목에 나오는 글을 우선한다. 동순위는 CMS 최신순 그대로 둔다.
export function readingQueue(cards: LensCard[], current: Pick<CmsLens,'id'|'headline'|'category'|'subcategory'|'lenses'>, skip: string[], editorialTopics: readonly string[] = []) {
  const ids = new Set([current.id, ...skip]);
  const titles = new Set([displayHeadline(current.headline)]);
  for (const card of cards) {
    if (ids.has(card.id)) titles.add(displayHeadline(card.headline));
  }
  const topics = new Set<string>(editorialTopics.filter(isTopic));
  for (const lens of current.lenses ?? []) {
    for (const {term} of lens.keywords ?? []) {
      const key = term.trim().replace(/\s*\([^)]*\)$/, '');
      if (isTopic(key)) topics.add(key);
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
  if (best) return item(best, keys[priority]);

  // 일치하는 단어 수, 같은 분야, 최신순으로 비교한다.
  const headlineTerms = titleTerms(current.headline);
  const category = section(current.category);
  const sameSection = (card: LensCard) => !!category && section(card.category) === category;
  let shared: string[] = [];
  for (const card of candidates) {
    const overlap = [...titleTerms(card.headline)].filter(t => headlineTerms.has(t));
    if (!overlap.length) continue;
    // 정치 기사로 넘어갈 때 제목 한 단어만으로 관련성을 단정하지 않는다.
    if (!sameSection(card) && section(card.category) === '정치' && overlap.length < 2) continue;
    if (overlap.length > shared.length ||
        (overlap.length === shared.length && best && !sameSection(best) && sameSection(card))) {
      shared = overlap;
      best = card;
    }
  }
  if (best) return item(best, shared[0]);
  if (!category) return null;
  const same = candidates.filter(sameSection);
  const next = same.find(card => current.subcategory && card.subcategory === current.subcategory) ?? same[0];
  return next ? item(next, next.subcategory === current.subcategory && current.subcategory
    ? current.subcategory : '같은 분야') : null;
}

/** 이어서 읽기 목록. 가장 가까운 글부터, 고른 글을 빼 가며 다음 글을 고른다. */
export function readingList(cards: LensCard[], current: Parameters<typeof readingQueue>[1], skip: string[], editorialTopics: readonly string[] = [], limit = 5) {
  const list: ReadingItem[] = [];
  while (list.length < limit) {
    const next = readingQueue(cards, current, [...skip, ...list.map(entry => entry.id)], editorialTopics);
    if (!next) break;
    list.push(next);
  }
  return list;
}
