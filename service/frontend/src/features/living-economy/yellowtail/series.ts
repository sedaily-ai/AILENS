import raw from './prices.json';

type Quote = [number, number];
type Day = [string, Quote];
const data: Record<string, string | number[]> = raw;
const days = Object.entries(data).sort(([a], [b]) => a.localeCompare(b));
const valid = days.filter(
  (row): row is Day =>
    Array.isArray(row[1]) &&
    row[1].length === 2 &&
    row[1].every(Number.isFinite) &&
    row[1][0] > 0 &&
    row[1][1] >= row[1][0],
);

export function median(numbers: number[]) {
  const sorted = numbers.slice().sort((a, b) => a - b);
  const n = sorted.length;
  return n ? (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2 : null;
}

function summary(rows: Day[]) {
  return {
    count: rows.length,
    low: median(rows.map(([, v]) => v[0])),
    high: median(rows.map(([, v]) => v[1])),
  };
}

// 검증본의 마지막 달. 한 해라도 빠진 날짜는 해당 비교에서만 제외한다.
export function compare(years: number[]) {
  const dates = Array.from({ length: 26 }, (_, i) => i + 1).filter((day) =>
    years.every((y) => valid.some(([date]) => date === String(y * 10000 + 1200 + day))),
  );
  return {
    dates,
    values: years.map((year) => ({
      year,
      ...summary(
        valid.filter(([date]) => date.startsWith(year + '12') && dates.includes(Number(date.slice(-2)))),
      ),
    })),
  };
}

export const pair = compare([2025, 2026]);
// 홈과 상세에서 같은 관측일과 전년 중앙값을 사용한다.
export function pairedPrice(previous: number | null, current: number | null) {
  if (
    !previous ||
    !current ||
    previous <= 0 ||
    current <= 0 ||
    !Number.isFinite(previous) ||
    !Number.isFinite(current)
  )
    return null;
  const change = (100 * (current - previous)) / previous;
  return { current, percent: (change > 0 ? '+' : '') + change.toFixed(1) + '%' };
}
const [prior, current] = pair.values;
export const yellowtail = {
  year: current.year,
  previousYear: prior.year,
  count: pair.dates.length,
  low: pairedPrice(prior.low, current.low),
  high: pairedPrice(prior.high, current.high),
};
export const five = compare([2022, 2023, 2024, 2025, 2026]);
export const months = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  ...summary(valid.filter(([d]) => Number(d.slice(4, 6)) === i + 1)),
}));
export const december = days.filter(([date]) => date.startsWith('202612'));
export const latest = valid.at(-1)!;
export const total = valid.length;
