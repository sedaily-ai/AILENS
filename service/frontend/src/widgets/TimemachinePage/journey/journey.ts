import { sources } from '@/features/news-feed/components/memory/data/dialStories';

export const milestones = [0,7,13,19,25,30,40,50,60];

export function journey(counts: Record<string,number>, birth: number | null) {
  const available = [...new Set([...sources.keys(),...Object.keys(counts).map(Number)])]
    .sort((a,b)=>a-b);
  const last = available[available.length-1];
  const stops = birth === null ? [1960,1988,1995,2002,2009,2018,last] :
    [...milestones.map(offset=>birth+offset),last];
  const years = [...new Set(stops)].filter(y=>available.includes(y));
  return { available, years, last };
}

/** Prefer the selected year. Only fall back when it has no published cards. */
export function yearCards<T extends { dateISO: string }>(cards: T[], year: number) {
  const distance = (card: T) => Math.abs(Number(card.dateISO.slice(0, 4)) - year);
  const exact = cards.filter(card => distance(card) === 0);
  const list = exact.length ? exact : cards.slice();
  list.sort((a, b) => distance(a) - distance(b) || a.dateISO.localeCompare(b.dateISO));
  return { exact: exact.length > 0, cards: exact.length ? list : list.slice(0, 3) };
}
