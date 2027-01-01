import { FRONT_PAGE_RULES } from '../components/birthday/lib/birthdayFrontPage';
import { isPaperlessSunday } from '../components/birthday/lib/birthdayNewspaper';

type Month = { year: number; month: number };
const FIRST = Number(FRONT_PAGE_RULES.archiveFrom.slice(0, 4)) * 12;
const LAG = 3; // 보관본은 두 달쯤 늦게 채워진다.
const pad = (n: number) => String(n).padStart(2, '0');

/** 보관본이 있는 기간(1990년 1월부터)에서 아무 달이나 고른다. today는 오늘 지면의 날짜, random은 0 이상 1 미만. */
export function randomIssueMonth(today: string, random: number): Month {
  const last = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 - LAG;
  const picked = FIRST + Math.floor(random * (last - FIRST + 1));
  return { year: Math.floor(picked / 12), month: (picked % 12) + 1 };
}

/** 그달에 실제로 나온 신문 가운데 하루. 목록(issues)을 받지 못했으면 일요일만 피해 고른다. */
export function randomIssueDay({ year, month }: Month, issues: string[], random: number): string {
  const all = Array.from({ length: new Date(Date.UTC(year, month, 0)).getUTCDate() }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`);
  const days = issues.length ? issues : all.filter((day) => !isPaperlessSunday(day) && new Date(day).getUTCDay() !== 0);
  return days[Math.floor(random * days.length)];
}
