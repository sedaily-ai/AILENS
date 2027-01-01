import { recentWindow, fishStory } from '../yellowtail/validate';

const base = 'https://my.sedaily.ai';
const paths = {
  living: '/embed/living',
  cards: '/embed/lens-card-data.json',
  live: '/api/v4/live',
  town: '/api/v4/town',
  account: '/api/auth/status',
  fish: '/api/v4/yellowtail',
} as const;

// 수집 서버는 JSON만 제공한다. 사용자의 쿠키, 임의 URL과 리다이렉트는 허용하지 않는다.
export async function fetchFeed(feed: keyof typeof paths, gu?: string): Promise<unknown> {
  const url = new URL(paths[feed], base);
  if (feed === 'town') {
    if (!gu || !/^\d{5}$/.test(gu)) return null;
    url.searchParams.set('gu', gu);
  }
  try {
    const response = await fetch(url, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(feed === 'live' ? 6500 : 3500),
      ...(feed === 'account'
        ? { cache: 'no-store' as const }
        : { next: { revalidate: feed === 'town' ? 30 : 120 } }),
    });
    if (response.ok && response.headers.get('content-type')?.includes('application/json'))
      return await response.json();
    console.warn('[mylens]', feed, response.status);
  } catch {
    console.warn('[mylens]', feed, 'unavailable');
  }
  return null;
}

const DAY = 86400000;
/** 홈 세 번째 칸에 쓸 수 있는 자료의 나이(일). 이보다 오래된 숫자는 오늘의 소식처럼 보이지 않게 뺀다. */
const FRESH_DAYS = 7;
const kstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
export function isFresh(date: unknown, today: string): boolean {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const age = (Date.parse(today) - Date.parse(date)) / DAY;
  return age >= 0 && age <= FRESH_DAYS;
}

/** 최근 7일 안에 공시된 실적 가운데 가장 새 것. 없으면 null. */
export function freshProfit(live: unknown, today: string) {
  const stocks = live && typeof live === 'object' && 'stocks' in live ? live.stocks : null;
  if (!stocks || typeof stocks !== 'object') return null;
  return Object.values(stocks as Record<string, unknown>)
    .flatMap((row) => { const profit = profitNumber(row); return profit?.company && isFresh(profit.filed, today) ? [profit] : []; })
    .sort((a, b) => b.filed!.localeCompare(a.filed!))[0] ?? null;
}

/** 최근 7일 안에 조사한 서울 장바구니에서 1년 전보다 값이 가장 크게 바뀐 품목. 없으면 null. */
export function freshBasket(live: unknown, today: string) {
  const basket = live && typeof live === 'object' && 'basket' in live ? live.basket : null;
  const items = basket && typeof basket === 'object' && 'items' in basket && Array.isArray(basket.items) ? basket.items as Record<string, unknown>[] : [];
  const rows = items.flatMap(({ name, unit, regday, price, yearAgoPrice: before }) =>
    typeof name === 'string' && typeof unit === 'string' && isFresh(regday, today)
    && typeof price === 'number' && price > 0 && typeof before === 'number' && before > 0
      ? [{ name, unit, date: regday as string, price, before, change: Math.round((price / before - 1) * 1000) / 10 }] : []);
  return rows.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0] ?? null;
}

// 회사 한 곳의 최근 분기 영업이익. 작년 금액은 자료에 없어 증감률로 되짚은 값이다.
export function profitNumber(row: unknown) {
  if (!row || typeof row !== 'object') return null;
  const { company, quarter, op, rcept, operatingProfitChange: change } = row as Record<string, unknown>;
  if (typeof change !== 'number' || !Number.isFinite(change)) return null;
  const at = typeof quarter === 'string' ? /^(\d{4})Q([1-4])$/.exec(quarter) : null;
  if (!at) return null;
  // DART 접수번호 앞 8자리가 공시한 날이다.
  const filed = typeof rcept === 'string' ? /^(\d{4})(\d{2})(\d{2})\d{6}$/.exec(rcept)?.slice(1).join('-') : undefined;
  const comparable = typeof op === 'number' && op > 0 && change > -100;
  return {
    ...(typeof company === 'string' && company && { company }),
    change,
    year: Number(at[1]),
    quarter: Number(at[2]),
    amounts: comparable ? [op / (1 + change / 100), op] : null,
    ...(filed && { filed }),
  };
}

// 홈 '까치의 생활경제' 세 칸. 세 번째 칸은 최근 7일 안에 나온 실적 공시, 없으면 최근 조사한 장바구니 가격이다. 한쪽 자료만 실패하면 그 칸만 빈다.
export async function fetchHomeLiving(): Promise<unknown> {
  const [living, live] = await Promise.all([fetchFeed('living'), fetchFeed('live')]);
  const today = kstToday();
  const profit = freshProfit(live, today);
  const basket = profit ? null : freshBasket(live, today);
  if (!profit && !basket) return living;
  return { ...(living && typeof living === 'object' ? living : {}), ...(profit ? { profit } : { basket }) };
}

export async function getAccountStatus() {
  const status = await fetchFeed('account');
  return {
    available: !!status && typeof status === 'object' && 'available' in status && status.available === true,
    custom: !!status && typeof status === 'object' && 'custom' in status && status.custom === true,
  };
}

export async function getYellowtail() {
  const raw = await fetchFeed('fish');
  if (!raw || typeof raw !== 'object' || !('prices' in raw)) return { recent: [], story: undefined };
  return { recent: recentWindow(raw.prices), story: fishStory('story' in raw ? raw.story : null) };
}
