import type { MomentId } from './moments';

/** 시각(0~23시)에 맞는 하늘 — 아침 5~11시, 점심 11~17시, 노을 17~20시, 밤 20~5시. */
export function skyAtHour(hour: number): MomentId {
  if (hour < 5 || hour >= 20) return 'bed';
  if (hour < 11) return 'walk';
  return hour < 17 ? 'lunch' : 'commute-home';
}

/* 홈 하늘 — 네 장면을 정각에 바꾸지 않고, 해가 뜨고 지는 시각을 기준으로 색을 끊김 없이 섞는다. */
const COLORS = ['a', 'm', 'b', 'h', 'p1', 'p2', 'p3'] as const;
const NUMBERS = ['st', 'cl', 'gr'] as const;
type Palette = Record<(typeof COLORS)[number], string> & Record<(typeof NUMBERS)[number], number>;

const NIGHT: Palette = { a: '#0b1733', m: '#182c58', b: '#34508a', h: 'rgba(96,132,190,.4)', p1: '#2c4a86', p2: '#1f3a72', p3: '#3d5f9c', st: 1, cl: 0.07, gr: 0.09 };
const DAWN: Palette = { a: '#5f84bd', m: '#b7c7dc', b: '#ffd3b1', h: 'rgba(255,184,134,.6)', p1: '#8fabd6', p2: '#f3cdb6', p3: '#a9c2e4', st: 0.12, cl: 0.35, gr: 0.08 };
const MORNING: Palette = { a: '#a3c8f0', m: '#e4ebf0', b: '#ffe8cf', h: 'rgba(255,214,165,.55)', p1: '#c9def5', p2: '#fbe6cf', p3: '#cfe2fb', st: 0, cl: 0.6, gr: 0.07 };
const DAY: Palette = { a: '#8fc3f4', m: '#cfe6fb', b: '#eaf5ff', h: 'rgba(255,255,255,.65)', p1: '#9fd0ff', p2: '#d8f0ff', p3: '#f4fbff', st: 0, cl: 0.75, gr: 0.06 };
const LATE: Palette = { a: '#a3c9ee', m: '#e3e9ec', b: '#ffe6c8', h: 'rgba(255,212,155,.58)', p1: '#c4dcf3', p2: '#fce3c6', p3: '#e9eef2', st: 0, cl: 0.65, gr: 0.07 };
const SUNSET: Palette = { a: '#f0a89c', m: '#ffc9a4', b: '#ffe3c2', h: 'rgba(255,179,107,.62)', p1: '#ffb09c', p2: '#ffcb9c', p3: '#f6b3a6', st: 0, cl: 0.55, gr: 0.08 };
const DUSK: Palette = { a: '#35528c', m: '#8299bf', b: '#efb99f', h: 'rgba(240,160,124,.5)', p1: '#4d6ca6', p2: '#c79c98', p3: '#6883b4', st: 0.35, cl: 0.25, gr: 0.09 };

const DAY_MS = 86_400_000;
/** 서울의 해 뜨고 지는 시각(시 단위 소수). 동지 07:47~17:24, 하지 05:11~19:57 사이를 계절에 따라 오간다(오차 15분 안팎). */
export function sunTimes(now: Date): { rise: number; set: number } {
  const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / DAY_MS);
  const winter = Math.cos((2 * Math.PI * (day + 10)) / 365);
  return { rise: 6.48 + 1.3 * winter, set: 18.67 - 1.28 * winter };
}

/** 뜬 뒤 지날 때까지의 비율(0~1)로 화면 자리를 정한다. x는 왼쪽 끝 -1 → 오른쪽 끝 1, y는 땅 0 → 꼭대기 1.
 *  가운데는 지면이 가리므로 양옆 여백을 따라 오르내리고, 꼭대기에서만 빠르게 건너간다. */
function arc(part: number) {
  const angle = Math.PI * part;
  const side = -Math.cos(angle);
  return { x: Math.sign(side) * Math.abs(side) ** 0.12, y: Math.sin(angle) };
}

export interface Sky { vars: Record<string, string>; sun: { x: number; y: number } | null; moon: { x: number; y: number } | null }

export function skyNow(now: Date): Sky {
  const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const { rise, set } = sunTimes(now);
  const stops: [number, Palette][] = [
    [0, NIGHT], [rise - 1.4, NIGHT], [rise - 0.1, DAWN], [rise + 1.5, MORNING], [rise + 3.6, DAY],
    [set - 3, DAY], [set - 1.3, LATE], [set - 0.1, SUNSET], [set + 0.7, DUSK], [set + 1.8, NIGHT], [24, NIGHT],
  ];
  const next = Math.max(1, stops.findIndex(([at]) => at > hour));
  const [from, before] = stops[next - 1];
  const [to, after] = stops[next];
  const t = (hour - from) / (to - from);
  const vars: Record<string, string> = {};
  for (const key of COLORS) vars[`--sky-${key}`] = `color-mix(in oklab, ${before[key]}, ${after[key]} ${(t * 100).toFixed(2)}%)`;
  for (const key of NUMBERS) vars[`--sky-${key}`] = (before[key] + (after[key] - before[key]) * t).toFixed(3);
  const up = hour >= rise && hour <= set;
  const night = 24 - set + rise;
  return {
    vars,
    sun: up ? arc((hour - rise) / (set - rise)) : null,
    moon: up ? null : arc((hour > set ? hour - set : hour + 24 - set) / night),
  };
}
