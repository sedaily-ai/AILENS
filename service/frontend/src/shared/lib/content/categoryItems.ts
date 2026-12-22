import { categoryMatches, type EconCategoryConfig } from '@ailens/domain';
import { fetchCmsPosts, fetchLensCards } from '@/shared/lib/api/cmsPostsApi';
import { buildArchiveItems, PAGE_SIZE } from './archiveItems';

// SSR과 브라우저의 갱신 경로가 같은 분류 규칙과 발행 무효화 태그를 쓴다.
export async function fetchCategorySource(config: EconCategoryConfig) {
  const [letters, cards] = await Promise.all([fetchCmsPosts('letters', undefined, PAGE_SIZE), fetchLensCards()]);
  const items = buildArchiveItems(letters, [], [], cards).filter(it => categoryMatches(config, it.category));
  return { items, hasCards: cards.length > 0 };
}

export async function fetchCategoryItems(config: EconCategoryConfig) {
  return (await fetchCategorySource(config)).items;
}
