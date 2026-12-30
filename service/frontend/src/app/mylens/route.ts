import { fetchFeed } from '@/features/living-economy/server/feeds';
import { dashboardDocument, dashboardTemplate } from '@/widgets/LivingDashboard/document';

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get('view') === 'yellowtail') {
    return new Response(null, { status: 308, headers: { Location: '/mylens/yellowtail' } });
  }
  const [template, live] = await Promise.all([dashboardTemplate(), fetchFeed('live')]);
  const html = dashboardDocument(template, live, process.env.NODE_ENV === 'production');
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'strict-origin',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
