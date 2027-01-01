export const places = {
  tokyo: ['도쿄', '東京', 'https://traininfo.jreast.co.jp/train_info/kanto.aspx', 'JR 동일본', 'JR東日本'],
  osaka: ['오사카', '大阪', 'https://trafficinfo.westjr.co.jp/kinki.html', 'JR 서일본', 'JR西日本'],
  kyoto: ['교토', '京都', 'https://trafficinfo.westjr.co.jp/kinki.html', 'JR 서일본', 'JR西日本'],
  fukuoka: ['후쿠오카', '福岡', 'https://www.jrkyushu.co.jp/trains/info/', 'JR 규슈', 'JR九州'],
  sapporo: ['삿포로', '札幌', 'https://www.jrhokkaido.co.jp/global/korean/', 'JR 홋카이도', 'JR北海道'],
  seoul: ['서울', 'ソウル', 'https://www.airportrailroad.com/intro', '공항철도', '空港鉄道'],
} as const;
export type City = keyof typeof places;
export const fieldIds = ['yen','cost','rain','fuji','food','spend'] as const;
export type TravelField = typeof fieldIds[number];
export type Plan = { fields?:TravelField[]; city: City; start: string; end: string; budget: string; exchanged: string; spent: string; companion?: keyof typeof companions; likes?: (typeof interests)[number][] };
export type Quote = { date: string; now: number };
export type Saved = { plan: Plan; quote: Quote | null };

export const todayKST = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
export function day(s: string) {
  const t = Date.parse(s);
  return /^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === s
    ? t / 86400000 : NaN;
}
export function validQuote(q: unknown, today: string): q is Quote {
  const data = q as Quote | null;
  return typeof data?.date === 'string' && day(data.date) <= day(today) && Number.isFinite(data.now) && data.now > 0;
}
export function canSave(p: Plan, allowUndated = false) {
  return !!p && Object.hasOwn(places, p.city) && typeof p.start === 'string' && typeof p.end === 'string' &&
    (day(p.end) >= day(p.start) || (allowUndated && !p.start && !p.end)) && [p.budget, p.exchanged, p.spent].every(v =>
      typeof v === 'string' && /^\d{0,10}$/.test(v)) &&
    Number(p.spent) <= Number(p.exchanged) &&
    (Number(p.budget) > 0 || (!p.budget && !p.spent && !p.exchanged));
}

export function report(p: Plan, today: string, quote: Quote | null, saved: Quote | null) {
  if (!canSave(p) || !p.budget) return null;
  const until = day(p.start) - day(today);
  const days = Math.max(0, day(p.end) - Math.max(day(today), day(p.start)) + 1);
  const remaining = Number(p.budget) - Number(p.spent);
  const needed = Math.max(0, Number(p.budget) - Number(p.exchanged));
  const convert = (rate: number) => Math.round(p.city === 'seoul' ? needed * 100 / rate : needed * rate / 100);
  const cost = validQuote(quote, today) && day(today) - day(quote.date) <= 7 ? convert(quote.now) : null;
  const diff = cost !== null && validQuote(saved, today) && quote && saved.date < quote.date ? cost - convert(saved.now) : null;
  return { until, days, remaining, needed, cost, diff, daily: days ? Math.floor(Math.max(0, remaining) / days) : 0 };
}

export const companions = {
  all: ['전체', '全体'], solo: ['혼자', 'ひとり'], friends: ['친구', '友人'],
  couple: ['부부·파트너', '夫婦・パートナー'], family: ['가족·친척', '家族・親族'],
} as const;
export const interests = ['맛집', '쇼핑', '건축·공간', '후지산'] as const;
export const travelKey = 'lens.travel.v1';
export const emptyPlan: Plan = { city: 'tokyo', start: '', end: '', budget: '', exchanged: '', spent: '' };

export function readTrip(): (Saved & { ja?: boolean }) | null {
  return parseTrip(localStorage.getItem(travelKey));
}

export function parseTrip(raw: string | null): (Saved & { ja?: boolean }) | null {
  if (!raw) return null;
  let saved;
  try { saved = JSON.parse(raw); } catch { return null; }
  const p = saved?.plan;
  if (!p || (p.fields !== undefined && (!Array.isArray(p.fields) || p.fields.some((id:TravelField)=>!fieldIds.includes(id)))) ||
      typeof p.city !== 'string' || (p.companion !== undefined &&
      (typeof p.companion !== 'string' || !Object.hasOwn(companions, p.companion))) ||
      (p.likes !== undefined && (!Array.isArray(p.likes) || !p.likes.every((i: string) => interests.some(v => v === i))))) return null;
  return canSave(p, true) ? saved : null;
}
