import { LIVING_CARDS, basketOf, chartPoints, dayCardLabel, profitOf, reading, type Point } from '@ailens/domain';

export const SITE = 'https://ailens.sedaily.ai';

export function livingPath(key?: string) {
  if (key === 'stock' || key === 'basket') return '/mylens?brief=' + key;
  return LIVING_CARDS.find(card => card.key === key)?.href ?? '/mylens';
}

export interface Indicator {
  key: string;
  title: string;
  basis: string;
  amount: string;
  context: string;
  source: string;
  action: string;
  chart: 'line' | 'bars';
  points: Point[];
}

export function indicators(feed: unknown): Indicator[] {
  const cards: Indicator[] = [];
  for (const card of LIVING_CARDS) {
    const data = reading(feed, card.key);
    if (!data) continue;
    const stamp = data.observed ? data.observed + ' 관측' : data.through + '까지';
    cards.push({
      ...card, amount: data.value === null ? '미관측' : data.value + card.unit,
      context: data.context, source: [card.scope, card.source + ' · ' + stamp].join('\n'),
      points: chartPoints(data, card.chart),
    });
  }
  const profit = profitOf(feed);
  const basket = basketOf(feed);
  if (profit) {
    cards.push({
      key: 'stock', title: '최근 실적', basis: profit.company + ' 영업이익',
      amount: (profit.change > 0 ? '+' : '') + profit.change + '%', context: '전년 같은 분기와 비교',
      source: '연결 기준 · ' + profit.year + '년 ' + profit.quarter + '분기\nOpenDART' + (profit.filed ? ' · ' + profit.filed + ' 공시' : ''),
      action: '실적 브리핑 보기', chart: 'bars', points: [],
    });
  } else if (basket) {
    cards.push({
      key: 'basket', title: '오늘의 장바구니', basis: basket.name + ' ' + basket.unit,
      amount: basket.price.toLocaleString('ko-KR') + '원',
      context: '1년 전보다 ' + Math.abs(basket.change) + '% ' + (basket.change < 0 ? '하락' : basket.change > 0 ? '상승' : '변동 없음'),
      source: '서울 소매가 · 매장마다 달라요\nKAMIS · ' + basket.date + ' 조사',
      action: '다른 품목 보기', chart: 'bars', points: [],
    });
  }
  return cards;
}

// 앱 안에서 열 수 있는 타임머신 상세 경로만 받는다.
export function memoryPath(value: unknown): string {
  if (typeof value === 'string' && /^\/timemachine\/result(?:\/|#date=)\d{4}-\d{2}-\d{2}$/.test(value)) {
    const day = value.slice(-10);
    const timestamp = Date.parse(day + 'T00:00:00Z');
    if (Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(day)) return value;
  }
  return typeof value === 'string' && /^\/timemachine\/(?:cards|topic)\/[\w-]+(?:#story-\d+)?$/.test(value)
    ? value : '/timemachine';
}

export interface Memory { title: string; date: string; path: string; image: string; category: string }

export function memories(feed: unknown): Memory[] {
  if (!feed || typeof feed !== 'object') return [];
  const { card, columns, day } = feed as Record<string, unknown>;
  const result: Memory[] = [];
  function add(story: unknown, image: unknown, category: unknown) {
    if (!story || typeof story !== 'object' || typeof image !== 'string' || typeof category !== 'string') return;
    const { title, date, href } = story as Record<string, unknown>;
    const path = memoryPath(href);
    if (path === '/timemachine' || typeof title !== 'string' || !title.trim() ||
        typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const uri = image.startsWith('/') ? SITE + image : image;
    if (!uri.startsWith(SITE + '/')) return;
    result.push({ title, date, image: uri, path, category });
  }
  if (card && typeof card === 'object' && 'date' in card && 'image' in card &&
      typeof card.date === 'string' && typeof day === 'string') {
    add(card, card.image, dayCardLabel(card.date, day));
  }
  if (Array.isArray(columns)) {
    for (const column of columns.slice(0, 3)) add(column?.lead, column?.image, column?.category);
  }
  return result;
}
