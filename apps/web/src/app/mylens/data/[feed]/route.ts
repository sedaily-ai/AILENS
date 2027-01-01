import { fetchFeed, fetchHomeLiving } from '@/features/living-economy/server/feeds';

export async function GET(request: Request, { params }: { params: Promise<{ feed: string }> }) {
  const { feed } = await params;
  if (feed !== 'town' && feed !== 'cards' && feed !== 'living' && feed !== 'live') return new Response(null, { status: 404 });
  const gu = new URL(request.url).searchParams.get('gu') ?? '';
  if (feed === 'town' && !/^\d{5}$/.test(gu)) return new Response(null, { status: 400 });
  const result = feed === 'living' ? await fetchHomeLiving() : await fetchFeed(feed, gu);
  if (feed === 'live' && (!result || typeof result !== 'object'
    || !('states' in result) || !result.states || typeof result.states !== 'object'
    || !('src' in result) || !result.src || typeof result.src !== 'object'
    || !('asOf' in result) || typeof result.asOf !== 'string')) {
    return Response.json(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json(result, {
    status: result ? 200 : 503,
    headers: {
      'X-Robots-Tag': 'noindex',
      'Cache-Control': feed === 'live' ? 'private, max-age=30' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
