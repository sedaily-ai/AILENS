import { forecast, regions } from '../../forecast';

export async function GET(_request: Request, { params }: { params: Promise<{city: string}> }) {
  const { city } = await params;
  if (!Object.hasOwn(regions, city)) return new Response(null, { status: 404 });
  const [office, area] = regions[city as keyof typeof regions];
  try {
    const res = await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/' + office + '.json', {
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(3000), next: { revalidate: 1800 },
    });
    const data = res.ok && forecast(await res.json(), area);
    if (data) return Response.json(data, { headers: { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } });
  } catch { /* 예보가 없어도 여행 예산과 공식 안내는 유지한다. */ }
  return Response.json(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
