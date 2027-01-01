import { sceneImage, sources } from '@/features/news-feed/components/memory/data/dialStories';
import { SITE_URL } from '@/shared/constants/site';
import { publicIssuePath } from '@/features/news-feed/components/memory/data/memoryRoutes';
import { cardImage, cardKey, cardPath, cardsPath, type MemoryCard } from './memoryCardData';

export const yearPath = (year: string) => cardsPath + '/year/' + year;
export const articleUrl = (id: string) => 'https://www.bigkinds.or.kr/v2/news/newsDetailView.do?newsId=02100311.' + id;
export const issueUrl = (card: MemoryCard) => SITE_URL + publicIssuePath(card.dateISO);
export const cardDescription = (card: MemoryCard) =>
  card.text.trim() || `${card.dateISO} 서울경제 ${card.id ? '기사' : '지면'} 기반 카드뉴스 ‘${card.title}’. 당시 보도를 AI로 재구성한 삽화와 자료 출처를 확인하세요.`;

export function publicIndex(groups: { cards: MemoryCard[] }[]) {
  const byKey = new Map<string, MemoryCard>();
  const years = new Map<string, MemoryCard[]>();
  for (const { cards } of groups) for (const card of cards) {
    const key = cardKey(card);
    if (card.ref || card.status || !/^(?:\d{4}|\d{17}|[a-f0-9]{32}|[a-f0-9]{40})$/.test(key)
      || !/^\/timemachine(?:-newspaper)?\/cards\/(?:editions\/)?[a-f0-9]+\.webp$/.test(cardImage(card))
      || !/^\d{4}-\d\d-\d\d$/.test(card.dateISO) || byKey.has(key)) continue;
    byKey.set(key, card);
    const year = card.dateISO.slice(0, 4);
    if (!years.has(year)) years.set(year, []);
    years.get(year)!.push(card);
  }
  for (const rows of years.values()) rows.sort((a,b) => b.dateISO.localeCompare(a.dateISO));
  return { byKey, years };
}

// 주소는 위에서 검증한 숫자·영문 키와 고정 경로만 사용한다. 과거 보도일은 카드 페이지의 수정일이 아니다.
export function cardSitemap({ byKey, years }: ReturnType<typeof publicIndex>) {
  const entries = [`<url><loc>${SITE_URL}${cardsPath}</loc></url>`];
  for (const year of years.keys()) {
    const scene = sources.has(Number(year))
      ? `<image:image><image:loc>${SITE_URL}${sceneImage(Number(year))}</image:loc></image:image>`
      : '';
    entries.push(`<url><loc>${SITE_URL}${yearPath(year)}</loc>${scene}</url>`);
  }
  for (const card of byKey.values()) {
    entries.push(`<url><loc>${SITE_URL}${cardPath(card)}</loc><image:image><image:loc>${SITE_URL}${cardImage(card)}</image:loc></image:image></url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>`;
}
