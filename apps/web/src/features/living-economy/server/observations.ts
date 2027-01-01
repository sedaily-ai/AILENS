import { profitNumber } from './feeds';

export type Observation = { label: string; basis: string; value: string; link?: string };
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
const amount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const format = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 4 });

export function districts(data: unknown) {
  return Object.entries(record(record(data).guCodes)).flatMap(([name, code]) =>
    typeof code === 'string' && /^11\d{3}$/.test(code) && /^[가-힣]+구$/.test(name) ? [{ name, code }] : []);
}

export function observations(slug: string, data: unknown): Observation[] {
  const live = record(data);
  const states = record(live.states);
  const interest = record(live.interest);
  const market = record(live.market);
  function point(label: string, basis: unknown, n: unknown, daily = false): Observation[] {
    if (!amount(n) || typeof basis !== 'string') return [];
    const date = daily ? basis : basis + '-01';
    const parsed = Date.parse(date);
    if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== date) return [];
    if (daily && n <= 0) return [];
    return [{ label, basis, value: format(n) + (daily ? '원/달러' : '%') }];
  }
  if (slug === 'earnings' && states.stock === 'live') {
    return Object.values(record(live.stocks)).flatMap(item => {
      const row = record(item);
      const p = profitNumber(row);
      if (!p?.company || !p.filed || !amount(row.op) || row.derived || typeof row.rcept !== 'string') return [];
      return [{ label: p.company, basis: p.year + '년 ' + p.quarter + '분기 · ' + p.filed + ' 공시',
        value: format(row.op) + '원', link: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=' + row.rcept }];
    });
  }
  if (slug === 'fuel') {
    const f = record(live.fuel);
    if (f.stale !== false || typeof f.gu !== 'string' || f.product !== '보통휘발유' || !amount(f.price) || f.price <= 0
      || typeof f.fetchedAt !== 'string' || !Number.isFinite(Date.parse(f.fetchedAt))) return [];
    const price = [{ label: f.gu + ' 보통휘발유', basis: new Date(f.fetchedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' KST 조회',
      value: format(f.price) + '원/L' }];
    if (amount(f.previous) && f.previous > 0) price.push({ label: '전일 평균', basis: '조회일 전일', value: format(f.previous) + '원/L' });
    return price;
  }
  if (slug === 'usd-krw' && states.market === 'live') {
    const current = point('매매기준율', market.fxDate, market.fx, true);
    return current.length ? current.concat(point('직전 관측일', market.fxPrevDate, market.fxPrev, true)) : [];
  }
  if (states.interest !== 'live') return [];
  if (slug === 'base-rate') return point('기준금리', interest.baseMonth, interest.baseRate);
  if (slug !== 'mortgage') return [];
  const current = point('신규 대출 평균', interest.ecosMonth, interest.ecosLatest);
  return current.length ? current.concat(point('직전 관측월', interest.ecosPrevMonth, interest.ecosPrev)) : [];
}
