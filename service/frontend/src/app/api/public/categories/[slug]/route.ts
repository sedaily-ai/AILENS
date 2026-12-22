import { ECON_CATEGORIES } from '@ailens/domain';
import { fetchCategoryItems } from '@/shared/lib/content/categoryItems';

// CloudFront 기본 정책은 쿼리 문자열을 구별하지 않는다. 경로에 있는 공개 분류만 입력으로 사용한다.
// 로그인, 사용자별 조건, 날짜 필터는 이 공유 응답에 넣지 않는다.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = ECON_CATEGORIES.find(c => c.slug === slug);
  const noStore = { 'Cache-Control': 'no-store' };
  if (!category) return Response.json({ items: [] }, { status: 404, headers: noStore });
  const items = await fetchCategoryItems(category);
  if (!items.length) return Response.json({ items: [] }, { headers: noStore });
  return Response.json({ items }, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=15' } });
}
