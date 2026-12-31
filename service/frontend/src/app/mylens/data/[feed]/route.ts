import { fetchFeed, fetchHomeLiving } from '@/features/living-economy/server/feeds';

export async function GET(request: Request, { params }: { params: Promise<{ feed: string }> }) {
  const { feed } = await params;
  if (feed !== 'town' && feed !== 'cards' && feed !== 'living') return new Response(null, { status: 404 });
  const gu = new URL(request.url).searchParams.get('gu') ?? '';
  if (feed === 'town' && !/^\d{5}$/.test(gu)) return new Response(null, { status: 400 });
  const result = feed === 'living' ? await fetchHomeLiving() : await fetchFeed(feed, gu);
  return Response.json(result, {
    status: result ? 200 : 503,
    headers: {
      'X-Robots-Tag': 'noindex',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
