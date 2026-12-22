import { expect, it } from 'vitest';
import { ECON_CATEGORIES } from '@ailens/domain';
import { buildCategoryJsonLd } from '@/shared/lib/seo/meta/buildCategoryPageMeta';
import type { ArchiveItem } from './archiveItems';
import { buildCategoryPage, categoryPagePath, parseCategoryPage } from './categoryPage';

const config = ECON_CATEGORIES.find(c => c.slug === 'markets')!;
const query = { page: 1, pageSize: 20, activeSub: 'all', dateRange: null };
const items: ArchiveItem[] = Array.from({ length: 48 }, (_, i) => ({
  key: String(i), kind: 'lens', title: String(i), href: '/news/' + i, excerpt: '', accent: '',
  date: i < 25 ? '2026-12-20' : '2026-12-19', avatarUrl: i % 2 ? '/img' : null,
  subcategory: i < 40 ? '국내증시' : '해외증시',
}));

it('첫 쪽의 대표·카드를 다음 쪽에서 제외하고 하위 탭과 최신 글은 전체 기준을 유지한다', () => {
  const pages = [1, 2, 3].map(page => buildCategoryPage(config, items, { ...query, page }));
  expect(pages.map(p => p.items.length)).toEqual([20, 20, 4]);
  expect(pages.map(p => p.featured.length)).toEqual([4, 0, 0]);
  expect(new Set(pages.flatMap(p => [...p.featured, ...p.items].map(i => i.key))).size).toBe(48);
  expect(pages[0].subTabValues).toEqual(['국내증시', '해외증시']);
  expect(pages[2].railItems).toEqual(pages[0].railItems);
  const ld = buildCategoryJsonLd(config, pages[1].items, 2);
  expect(ld.url).toMatch(/\/markets\/page\/2$/);
  expect(ld.mainEntity.itemListElement.map(i => i.name)).toEqual(pages[1].items.map(i => i.title));
});

it('사진이 2~3건이면 상단에서 표시하지 않은 사진 기사도 목록에 남긴다', () => {
  const data = buildCategoryPage(config, items.slice(0, 6), query);
  expect(data.featured).toHaveLength(1);
  expect(data.totalCount).toBe(5);
});

it('하위 분류와 기간을 먼저 적용하고 페이지 범위를 조정한다', () => {
  const options = { ...query, page: 3, pageSize: 50, dateRange: { from: '2026-12-19', to: '2026-12-19' } };
  const result = buildCategoryPage(config, items, { ...options, activeSub: '국내증시' });
  expect(result).toMatchObject({ currentPage: 1, totalCount: 15, featured: [] });
  expect(result.items).toEqual(items.slice(25, 40));
  expect(buildCategoryPage(config, items, { ...options, activeSub: '정책' }).items).toEqual([]);
});

it('공유 캐시 경로를 왕복하고 허용 목록 밖의 조건은 거절한다', () => {
  const state = { ...query, pageSize: 100, activeSub: 'IB&Deal', dateRange: { from: '2026-12-01', to: '2026-12-21' } };
  const path = categoryPagePath('markets', state);
  expect(parseCategoryPage('markets', path.split('/').slice(-4).map(decodeURIComponent))).toEqual(state);
  for (const input of ['1/20/all', '1/20/all/any/0', '0/20/all/any', '2/25/all/any', '1/50/미등록/any',
    '1/20/all/2026-02-30_2026-03-01', '1/20/all/2026-03-02_2026-03-01']) {
    expect(parseCategoryPage('markets', input.split('/'))).toBeNull();
  }
});
