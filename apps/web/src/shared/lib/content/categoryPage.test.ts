import { afterEach, expect, it, vi } from 'vitest';
import { ECON_CATEGORIES } from '@ailens/domain';
import { buildCategoryJsonLd } from '@/shared/lib/seo/meta/buildCategoryPageMeta';
import { fetchCategoryPage } from './categoryItems';
import { categoryPagePath, parseCategoryPage } from './categoryPage';

vi.mock('@/shared/config/apiClient', () => ({ CMS_API_URL: 'https://cms.test' }));
afterEach(() => { vi.unstubAllGlobals(); });

const config = ECON_CATEGORIES.find(c => c.slug === 'markets')!;
const query = { page: 1, pageSize: 20, activeSub: 'all', dateRange: null };
const cards = Array.from({ length: 20 }, (_, i) => ({
  id: String(i), headline: '기사 ' + i, category: '증시', date: '2026-12-20', context: '',
}));
const data = { items: cards, featured: [], rail: cards.slice(0, 10),
  subcategories: ['국내증시', '해외증시'], page: 60, total: 1205 };

it('60쪽 요청 한 번으로 현재 쪽과 전체 개수를 복원하고 같은 쪽을 검색 데이터에 싣는다', async () => {
  const request = vi.fn().mockResolvedValue(Response.json(data));
  vi.stubGlobal('fetch', request);
  const result = await fetchCategoryPage(config, { ...query, page: 60 });
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith('https://cms.test/api/v2/posts/cards/category?slug=markets&page=60&size=20',
    { cache: 'force-cache', next: { tags: ['posts:lens'], revalidate: 300 } });
  expect(result).toMatchObject({ currentPage: 60, totalPages: 61, totalCount: 1205, featured: [] });
  expect(result.items).toHaveLength(20);
  expect(result.subTabValues).toEqual(['국내증시', '해외증시']);
  expect(result.railItems).toHaveLength(10);
  const ld = buildCategoryJsonLd(config, result.items, 60);
  expect(ld.url).toMatch(/\/markets\/page\/60$/);
  expect(ld.mainEntity.itemListElement.map(i => i.name)).toEqual(result.items.map(i => i.title));
});

it('하위 탭과 기간을 인코딩하고 빈 기간에도 최신 글을 유지한다', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ ...data, page: 1, items: [], total: 0 }));
  vi.stubGlobal('fetch', request);
  const result = await fetchCategoryPage(config, { ...query, activeSub: 'IB&Deal', pageSize: 50,
    dateRange: { from: '2026-12-19', to: '2026-12-19' } });
  expect(request).toHaveBeenCalledWith(
    'https://cms.test/api/v2/posts/cards/category?slug=markets&page=1&size=50&sub=IB%26Deal&start=2026-12-19&end=2026-12-19',
    { cache: 'no-store' });
  expect(result.items).toEqual([]);
  expect(result.railItems).toHaveLength(10);
  expect(result.subTabValues).toContain('IB&Deal');
});

it('CMS 오류와 불완전한 쪽을 빈 결과로 보내거나 전체 목록으로 대체하지 않는다', async () => {
  const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ ...data, page: 1, items: [] }));
  vi.stubGlobal('fetch', request);
  await expect(fetchCategoryPage(config, query)).rejects.toThrow('503');
  await expect(fetchCategoryPage(config, query)).rejects.toThrow('Invalid CMS');
  expect(request).toHaveBeenCalledTimes(2);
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
