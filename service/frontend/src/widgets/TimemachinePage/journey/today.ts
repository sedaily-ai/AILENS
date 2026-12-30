import { dateGap } from './similar';
import { scrollTarget } from '@/features/news-feed/components/memory/data/paperCalendar';

/** 연도를 고르기 전 첫 화면에서 돌아보는 햇수. */
export const YEARS_BACK = 20;

/** 고른 해의 오늘과 같은 날짜(YYYY-MM-DD). 2월 29일이 없는 해는 28일로 본다. */
export function sameDay(year: number, today: string): string {
  const day = year + today.slice(4);
  return today.endsWith('-02-29') && new Date(Date.UTC(year, 1, 29)).getUTCMonth() !== 1 ? year + '-02-28' : day;
}

/** 그날 볼 신문의 날짜. 신문이 없으면 바로 앞 신문, 그해에 앞 신문이 없으면(창간·복간 전, 새해 첫날) 그해 다음 신문. */
export function issueFor(day: string): string {
  const inYear = (date: string) => date.slice(0, 4) === day.slice(0, 4);
  const before = scrollTarget(day, -1);
  if (inYear(before)) return before;
  const after = scrollTarget(day, 1);
  return inYear(after) ? after : before;
}

/** 기준 날짜와 가까운 순서. 같은 날짜가 맨 앞이고, 차이가 같으면 먼저 일어난 일이 앞이다. */
export function closestTo<T>(rows: readonly T[], day: string, dateOf: (row: T) => string): T[] {
  const gap = (row: T) => dateGap(dateOf(row), day);
  return [...rows].sort((a, b) => gap(a) - gap(b) || dateOf(a).localeCompare(dateOf(b)));
}

/** 기사가 아닌 시세표·안내의 이름. */
const TABLE = /^(?:주요|오늘의?|금주의?)?\s*(?:경제\s?)?(?:지표|증시|시세|환율|날씨|운세|일정|시황|인사|부고|알림)$/;
/** 기사 제목인지. '[MARKET INDEX]'처럼 괄호로만 된 이름과 '주요 경제지표' 같은 표 이름은 뺀다. */
export const isHeadline = (title: string) => {
  const text = title.replace(/^\s*[[<【(][^\]>】)]*[\]>】)]/, '').trim();
  return /[가-힣]/.test(text) && !TABLE.test(text);
};
