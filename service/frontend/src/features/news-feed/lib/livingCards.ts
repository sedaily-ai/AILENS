export const LIVING_FEED = '/mylens/data/living';

export interface LivingCard {
  key: string;

  title: string;
  source: string;
  unit: string;
  basis: string;
  /** 숫자를 잘못 읽지 않게 카드에 늘 보이는 조건. */
  scope: string;
  chart: 'line' | 'bars';
  note: string;
  action: string;
  href: string;
}

export const LIVING_CARDS: LivingCard[] = [
  {
    key: 'yen', title: '일본 여행', basis: '100엔당 매매기준율', scope: '은행 실시간·현찰 환율과 달라요', chart: 'line', source: '한국은행 ECOS',
    unit: '원', note: '하루 한 번 고시하는 매매기준율 · 환전 수수료 제외 · 은행의 실시간·현찰 환율과 다름',
    action: '내 예산 계산하기',
    href: '/mylens?topic=fx&card=fx-jpy&from=ailens',
  },
  {
    key: 'yellowtail', title: '포항 방어', basis: '마리당 최저 위판가', scope: '포항수협 판매1과 · 활어 · 규격 ‘대’', chart: 'bars', source: '해양수산부',
    unit: '원', note: '포항수협 판매1과 · 활어 · 규격 ‘대’ · 소매가나 전국 평균이 아님 · 월별 일일 저가 중앙값(2021.12.27~2026.12.26)',
    action: '위판 기록 보기',
    href: '/mylens/yellowtail',
  },
];

export interface Point { date: string; value: number | null }
interface Reading {
  series?: Point[];
  value: string | null;
  observed: string | null;
  through?: string;
  context: string;
  position?: number | null;
}
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;

export function reading(feed: unknown, key: string): Reading | null {
  if (!feed || typeof feed !== 'object') return null;
  const row: Partial<Reading> | null = (feed as Record<string, Partial<Reading>>)[key];
  if (!row || typeof row.context !== 'string' || !row.context.trim()) return null;
  if (row.through !== undefined && !date(row.through)) return null;
  if (row.value === null && row.observed === null && row.through) return { through:row.through, value:null, observed:null, context:row.context };
  if (!date(row.observed) || (row.through && row.observed > row.through)) return null;
  if (typeof row.value !== 'string' || !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(row.value)) return null;
  if (row.position != null && !(Number.isFinite(row.position) && row.position >= 0 && row.position <= 100)) return null;
  return {series:row.series, value:row.value, observed:row.observed, through:row.through, context:row.context, position:row.position};
}

// 본문 숫자와 같은 관측값으로 끝나는 시계열만 그린다.
export function chartPoints(row: Reading | null, chart: LivingCard['chart']): Point[] {
  const points = row?.series;
  if (!row?.value || !Array.isArray(points) || points.length < 2 || points.length > 366) return [];
  const daily = chart === 'bars';
  if (daily && (points.length !== 14 || points.at(-1)?.date !== row.through)) return [];
  for (const [i,p] of points.entries()) {
    if (!date(p?.date)) return [];
    if (i) {
      const elapsed = Date.parse(p.date) - Date.parse(points[i-1].date);
      if (elapsed <= 0 || (daily && elapsed !== 86400000)) return [];
    }
    if (daily && p.value === null) continue;
    if (typeof p.value !== 'number' || !Number.isFinite(p.value) || p.value <= 0) return [];
  }
  const last = points.filter(p=>p.value !== null).at(-1);
  return last && last.date === row.observed && last.value === Number(row.value.replaceAll(',','')) ? points : [];
}

export interface Profit { company: string; change: number; year: number; quarter: number; amounts: [number, number] | null; filed?: string }

/** '최근 실적' 칸 — 최근 7일 안에 공시한 회사의 분기 영업이익, 전년 동기 대비 증감률. */
export function profitOf(feed: unknown): Profit | null {
  const row = feed && typeof feed === 'object' ? (feed as { profit?: Partial<Profit> }).profit : null;
  if (!row || typeof row.company !== 'string' || !row.company || !Number.isFinite(row.change) || !Number.isInteger(row.year) || !Number.isInteger(row.quarter)) return null;
  const amounts = Array.isArray(row.amounts) && row.amounts.length === 2 && row.amounts.every((n) => Number.isFinite(n) && n > 0) ? row.amounts : null;
  return { company: row.company, change: row.change!, year: row.year!, quarter: row.quarter!, amounts, ...(date(row.filed) && { filed: row.filed }) };
}

export interface Basket { name: string; unit: string; date: string; price: number; before: number; change: number }

/** '오늘의 장바구니' 칸 — 최근 7일 안에 새로 나온 실적이 없을 때 보인다. */
export function basketOf(feed: unknown): Basket | null {
  const row = feed && typeof feed === 'object' ? (feed as { basket?: Partial<Basket> | null }).basket : null;
  if (!row || typeof row.name !== 'string' || typeof row.unit !== 'string' || !date(row.date)) return null;
  const { price, before, change } = row;
  if (![price, before].every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0) || !Number.isFinite(change)) return null;
  return { name: row.name, unit: row.unit, date: row.date, price: price!, before: before!, change: change! };
}
