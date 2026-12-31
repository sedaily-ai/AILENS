import { SITE_URL } from '@/shared/constants/site';
import type { DayCard } from '@/features/news-feed';
import { cardImage, cardKey, type MemoryCard } from './memoryCardData';
import { dateGap } from './similar';
import { sameDay, YEARS_BACK } from './today';

/** 오늘(YYYY-MM-DD)에서 20년 전 같은 날. */
export const dayBack = (today: string) => sameDay(Number(today.slice(0, 4)) - YEARS_BACK, today);

const DAY = 86400000;
const plus = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
/** 며칠 안에 다시 나오지 않게 하는 간격. */
const REST = 5;

/**
 * 그해 카드에서 day에 보여 줄 한 장. 그날 기사가 있으면 그 카드, 없으면 가장 가까운 날의 카드다.
 * 기사가 없는 날이 이어져도 같은 카드가 며칠씩 남지 않도록, 새해 첫날부터 차례로 골라 최근 나온 카드와 곧 제 날짜에 나올 카드를 건너뛴다.
 */
export function pickDayCard(cards: readonly MemoryCard[], day: string): MemoryCard | null {
  const year = cards.filter((card) => card.dateISO.slice(0, 4) === day.slice(0, 4));
  let recent: MemoryCard[] = [];
  for (let at = day.slice(0, 4) + '-01-01'; ; at = plus(at, 1)) {
    const soon = plus(at, REST);
    const nearest = (rows: MemoryCard[]) => rows.reduce<MemoryCard | null>((best, card) =>
      (!best || dateGap(card.dateISO, at) < dateGap(best.dateISO, at) ? card : best), null);
    const picked = year.find((card) => card.dateISO === at)
      ?? nearest(year.filter((card) => !recent.includes(card) && !(card.dateISO > at && card.dateISO <= soon)))
      ?? nearest(year);
    if (!picked || at >= day) return picked;
    recent = [picked, ...recent].slice(0, REST);
  }
}

export function toDayCard(card: MemoryCard): DayCard {
  const image = cardImage(card);
  const key = cardKey(card);
  return {
    key, title: card.title, date: card.dateISO,
    image: image.startsWith('/timemachine-newspaper/') ? SITE_URL + image : image,
    href: `/timemachine/memories?card=${encodeURIComponent(key)}`,
  };
}
