import { econSubcategoriesFor, type EconCategoryConfig } from '@ailens/domain';
import type { ArchiveItem } from './archiveItems';
import type { DateRange } from '@/shared/ui/list/DateRangeFilter';

export type CategoryPageQuery = { activeSub: string; dateRange: DateRange | null; pageSize: number; page: number };
export const CATEGORY_SIZES = [20, 50, 100];

export function validDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

// CloudFront가 쿼리 문자열을 구분하지 않으므로 공개 목록 조건은 모두 경로로 보낸다.
export function categoryPagePath(slug: string, { page, pageSize, activeSub, dateRange }: CategoryPageQuery) {
  const range = dateRange ? `${dateRange.from}_${dateRange.to}` : 'any';
  return `/api/public/categories/${slug}/page/${page}/${pageSize}/${encodeURIComponent(activeSub)}/${range}`;
}

export function parseCategoryPage(slug: string, parts: string[]): CategoryPageQuery | null {
  const [n, size, activeSub, range] = parts;
  if (parts.length !== 4 || !/^[1-9]\d*$/.test(n) || !Number.isSafeInteger(Number(n))) return null;
  if (!CATEGORY_SIZES.some(s => String(s) === size)) return null;
  if (activeSub !== 'all' && !econSubcategoriesFor(slug).includes(activeSub)) return null;
  let dateRange = null;
  if (range !== 'any') {
    const [from, to, extra] = range.split('_');
    if (extra !== undefined || !validDate(from) || !validDate(to) || from > to) return null;
    dateRange = { from, to };
  }
  return { page: Number(n), pageSize: Number(size), activeSub, dateRange };
}

export function buildCategoryPage(config: EconCategoryConfig, all: ArchiveItem[], query: CategoryPageQuery) {
  const { activeSub, dateRange, pageSize, page } = query;
  const subTabValues = econSubcategoriesFor(config.slug).filter(sub =>
    sub === activeSub || all.some(it => it.subcategory === sub));
  const bySub = activeSub === 'all' ? all : all.filter(it => it.subcategory === activeSub);
  const filtered = dateRange ? bySub.filter(it => it.date >= dateRange.from && it.date <= dateRange.to) : bySub;

  // 상단에 실제 표시하는 기사만 모든 페이지에서 제외한다. 사진이 2~3건이면 대표 1건만 노출한다.
  const photos = activeSub === 'all' && !dateRange ? filtered.filter(it => it.avatarUrl && it.href).slice(0, 4) : [];
  const featured = photos.length === 4 ? photos : photos.slice(0, 1);
  const used = new Set(featured.map(it => it.key));
  const list = filtered.filter(it => !used.has(it.key));
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const railItems = bySub.filter(it => it.href).slice(0, 10).map(it => ({
    key: it.key, href: it.href!, title: it.title, thumb: it.avatarUrl, label: it.category ?? config.label,
  }));
  return {
    items: list.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    featured: currentPage === 1 ? featured : [],
    railItems, subTabValues, currentPage, totalPages, totalCount: list.length,
  };
}

export type CategoryPageData = ReturnType<typeof buildCategoryPage>;
