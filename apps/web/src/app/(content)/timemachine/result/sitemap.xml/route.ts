import { SITE_URL } from '@/shared/constants/site';
import { newspaperImageUrl } from '@/features/news-feed/components/birthday/lib/newspaperUrls';
import { publicIssuePath } from '@/features/news-feed/components/memory/data/memoryRoutes';
import { archivedDates } from '@/features/news-feed/components/memory/data/paperCalendar';

export const dynamic = 'force-static';

export function GET() {
  const entries = archivedDates().map(day =>
    `<url><loc>${SITE_URL}${publicIssuePath(day)}</loc><image:image><image:loc>${SITE_URL}${newspaperImageUrl(day)}</image:loc></image:image></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
