import { categoryMatches, econSubcategoriesFor, type EconCategoryConfig } from '@ailens/domain';
import { fetchCategoryCards, fetchCmsPosts, fetchLensCards, type LensCard } from '@/shared/lib/api/cmsPostsApi';
import { buildArchiveItems, PAGE_SIZE } from './archiveItems';
import type { CategoryPageData, CategoryPageQuery } from './categoryPage';

// 이전 웹 버전의 전체 목록 경로 전용. 새 SSR과 갱신은 아래 페이지 조회만 사용한다.
export async function fetchCategoryItems(config: EconCategoryConfig) {
  const [letters, cards] = await Promise.all([fetchCmsPosts('letters', undefined, PAGE_SIZE), fetchLensCards()]);
  return buildArchiveItems(letters, [], [], cards).filter(it => categoryMatches(config, it.category));
}

export async function fetchCategoryPage(config: EconCategoryConfig, query: CategoryPageQuery): Promise<CategoryPageData> {
  const { activeSub, dateRange, page, pageSize } = query;
  const data = await fetchCategoryCards(config.slug, page, pageSize, activeSub, dateRange);
  const rows = (cards: LensCard[]) => buildArchiveItems([], [], [], cards);
  const subTabValues = econSubcategoriesFor(config.slug).filter(sub =>
    sub === activeSub || data.subcategories.includes(sub));
  const railItems = rows(data.rail).map(it => ({
    key: it.key, href: it.href!, title: it.title, thumb: it.avatarUrl, label: it.category ?? config.label,
  }));
  return {
    items: rows(data.items), featured: rows(data.featured), railItems, subTabValues,
    currentPage: data.page, totalPages: Math.max(1, Math.ceil(data.total / pageSize)), totalCount: data.total,
  };
}
