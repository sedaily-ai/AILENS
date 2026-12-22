import { ECON_CATEGORIES } from '@ailens/domain';
import { fetchCategoryPage } from '@/shared/lib/content/categoryItems';
import { parseCategoryPage } from '@/shared/lib/content/categoryPage';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; parts: string[] }> }) {
  const { slug, parts } = await params;
  const config = ECON_CATEGORIES.find(c => c.slug === slug);
  const query = parseCategoryPage(slug, parts);
  const noStore = { 'Cache-Control': 'no-store' };
  if (!config || !query) return Response.json(null, { status: 404, headers: noStore });
  const data = await fetchCategoryPage(config, query).catch(error => {
    console.error('[category-page] 목록 조회 실패', config.slug, error);
    return null;
  });
  if (!data) return Response.json(null, { status: 503, headers: noStore });
  const headers = !data.railItems.length || query.dateRange || query.page > data.totalPages
    ? noStore : { 'Cache-Control': 'public, max-age=0, s-maxage=15' };
  return Response.json(data, { headers });
}
