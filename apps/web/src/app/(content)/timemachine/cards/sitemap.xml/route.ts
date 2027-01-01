import { publicCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { cardSitemap } from '@/widgets/TimemachinePage/journey/publicCards';

export async function GET() {
  try {
    return new Response(cardSitemap(await publicCards()), { headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    } });
  } catch {
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '300' } });
  }
}
