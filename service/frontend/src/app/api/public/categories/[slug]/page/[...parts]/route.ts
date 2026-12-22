import { ECON_CATEGORIES } from '@ailens/domain';
import { fetchCategorySource } from '@/shared/lib/content/categoryItems';
import { buildCategoryPage, parseCategoryPage } from '@/shared/lib/content/categoryPage';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; parts: string[] }> }) {
  const { slug, parts } = await params;
  const config = ECON_CATEGORIES.find(c => c.slug === slug);
  const query = parseCategoryPage(slug, parts);
  const noStore = { 'Cache-Control': 'no-store' };
  if (!config || !query) return Response.json(null, { status: 404, headers: noStore });
  const { items, hasCards } = await fetchCategorySource(config);
  // CMS 장애로 전체 목록이 비었으면 이미 표시한 목록을 지우지 않는다. 필터가 빈 결과인 경우는 정상이다.
  if (!hasCards) return Response.json(null, { status: 503, headers: noStore });
  const data = buildCategoryPage(config, items, query);
  const headers = !items.length || query.dateRange || query.page > data.totalPages
    ? noStore : { 'Cache-Control': 'public, max-age=0, s-maxage=15' };
  return Response.json(data, { headers });
}
