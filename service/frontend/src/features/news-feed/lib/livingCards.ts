export const LIVING_FEED = process.env.NEXT_PUBLIC_LIVING_FEED || 'https://my.sedaily.ai/embed/living';

export interface LivingCard {
  key: string;
  category: string;
  title: string;
  source: string;
  unit: string;
  basis: string;
  image?: string;
  note: string;
  action: string;
  href: string;
}

export const LIVING_CARDS: LivingCard[] = [
  {
    key: 'yen', category: '환전', title: '100엔을 바꾸려면?', basis: '100엔당', image: '/living/japan.svg', source: '한국은행 ECOS',
    unit: '원', note: '매매기준율 · 환전 수수료 제외',
    action: '내 여행 예산 계산하기',
    href: 'https://my.sedaily.ai/?topic=fx&card=fx-jpy&from=ailens',
  },
  {
    key: 'yellowtail', category: '제철 수산물', title: '방어 한 마리 최저가는?', basis: '마리당 최저 위판가', image: '/living/fish.svg', source: '해양수산부',
    unit: '원', note: '포항수협 판매1과 · 활어 · 규격 ‘대’',
    action: '방어 시세와 관측일 보기',
    href: 'https://my.sedaily.ai/yellowtail',
  },
];

interface Reading {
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
  if (row.value === null && row.observed === null && row.through) return { ...row, value:null, observed:null, context:row.context };
  if (!date(row.observed) || (row.through && row.observed > row.through)) return null;
  if (typeof row.value !== 'string' || !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(row.value)) return null;
  if (row.position != null && !(Number.isFinite(row.position) && row.position >= 0 && row.position <= 100)) return null;
  return {value:row.value, observed:row.observed, through:row.through, context:row.context, position:row.position};
}
