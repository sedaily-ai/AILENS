import { sources } from '@/features/news-feed/components/memory/data/dialStories';

/** 고를 수 있는 연도. 지면 그림이나 카드가 있는 해를 이른 순서로. */
export const availableYears = (counts: Record<string, number>) =>
  [...new Set([...sources.keys(), ...Object.keys(counts).map(Number)])].sort((a, b) => a - b);

/** Prefer the selected year. Only fall back when it has no published cards. */
export function yearCards<T extends { dateISO: string }>(cards: T[], year: number) {
  const distance = (card: T) => Math.abs(Number(card.dateISO.slice(0, 4)) - year);
  const exact = cards.filter(card => distance(card) === 0);
  const list = exact.length ? exact : cards.slice();
  list.sort((a, b) => distance(a) - distance(b) || a.dateISO.localeCompare(b.dateISO));
  return { exact: exact.length > 0, cards: exact.length ? list : list.slice(0, 3) };
}
