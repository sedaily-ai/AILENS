import { econSubcategoriesFor } from '@ailens/domain';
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

export type CategoryPageData = {
  items: ArchiveItem[];
  featured: ArchiveItem[];
  railItems: { key: string; href: string; title: string; thumb: string | null; label: string }[];
  subTabValues: string[];
  currentPage: number;
  totalPages: number;
  totalCount: number;
};
