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

// 마이렌즈 첫 화면의 '오늘의 숫자' 기본값과 같은 NAVER 영업이익. 작년 금액은 자료에 없어 증감률로 되짚은 값이다.
export function profitNumber(live: unknown) {
  const stocks = live && typeof live === 'object' && 'stocks' in live ? live.stocks : null;
  const row = stocks && typeof stocks === 'object' ? (stocks as Record<string, unknown>)['035420'] : null;
  if (!row || typeof row !== 'object') return null;
  const { quarter, op, operatingProfitChange: change } = row as Record<string, unknown>;
  if (typeof change !== 'number' || !Number.isFinite(change)) return null;
  const at = typeof quarter === 'string' ? /^(\d{4})Q([1-4])$/.exec(quarter) : null;
  if (!at) return null;
  const comparable = typeof op === 'number' && op > 0 && change > -100;
  return {
    change,
    year: Number(at[1]),
    quarter: Number(at[2]),
    amounts: comparable ? [op / (1 + change / 100), op] : null,
  };
}

// 홈 '까치의 생활경제' 세 칸. 한쪽 자료만 실패하면 그 칸만 빈다.
export async function fetchHomeLiving(): Promise<unknown> {
  const [living, live] = await Promise.all([fetchFeed('living'), fetchFeed('live')]);
  const profit = profitNumber(live);
  if (!profit) return living;
  return { ...(living && typeof living === 'object' ? living : {}), profit };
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
