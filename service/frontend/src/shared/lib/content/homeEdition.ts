import { PAPER_SECTION_VALUES, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { pickLensPostsForHome } from './homeFeedTrim';

/** 신문이 없는 날의 홈. day = 화면에 보일 날짜, paper = 가장 최근 지면 날짜, fresh = 종합 면이 그날 새로 나온 일반 기사인지. */
export type RestDay = { online?: import('./onlineHeadlines').OnlineHeadline[]; day: string; paper: string; fresh: boolean };

const DAY = 86400000;
const PER_SECTION = 4;
const RECENT_DAYS = 9; // 다시 보여 줄 지면의 범위. 마지막 지면부터 세어, 연휴가 길어져도 고르는 묶음이 그대로라 겹치지 않는다.
const minus = (day: string, n: number) => new Date(Date.parse(day) - n * DAY).toISOString().slice(0, 10);

/**
 * 오늘 홈에 실을 기사. 지면이 있는 날은 그날 지면을 그대로 싣는다.
 * 일요일·휴간일처럼 지면이 없는 날은 최근 지면(바로 전 지면 제외)에서 면마다 네 건을 골라, 신문이 쉬어도 홈이 날마다 바뀌게 한다.
 * 지면은 아침 7시부터 올라온다. 일요일이 아니면 낮 12시까지는 어제 화면을 두고 기다린다.
 */
export function homeEdition(posts: CmsLens[], now: Date = new Date()): { posts: CmsLens[]; rest: RestDay | null } {
  const sections: readonly string[] = PAPER_SECTION_VALUES;
  const normal = { posts: pickLensPostsForHome(posts), rest: null };
  const papers = posts.filter((p) => p.paper_section && sections.includes(p.paper_section));
  const paper = papers.reduce((last, p) => (p.date > last ? p.date : last), '');
  if (!paper) return normal;

  const kst = new Date(now.getTime() + 9 * 3600000);
  const today = kst.toISOString().slice(0, 10);
  const waiting = kst.getUTCDay() !== 0 && kst.getUTCHours() < 12 && !posts.some((p) => p.date === today);
  const day = waiting ? minus(today, 1) : today;
  if (paper >= day) return normal;

  const restDays = Math.round((Date.parse(day) - Date.parse(paper)) / DAY);
  const news = posts.filter((p) => !p.paper_section && p.date === day).slice(0, PER_SECTION);
  const picked = sections.flatMap((section) => {
    if (section === '전체' && news.length) return news.map((p, i) => ({ ...p, paper_section: '전체' as const, display_order: i }));
    // 면마다 앞자리에 실렸던 기사부터. 쉬는 날이 이어지면 다음 네 건으로 넘어간다.
    const pool = papers
      .filter((p) => p.paper_section === section && p.date < paper && p.date >= minus(paper, RECENT_DAYS))
      .sort((a, b) => (a.display_order ?? 99) - (b.display_order ?? 99) || b.date.localeCompare(a.date));
    if (pool.length < PER_SECTION) return normal.posts.filter((p) => p.paper_section === section);
    const start = (restDays - 1) * PER_SECTION;
    return Array.from({ length: PER_SECTION }, (_, i) => pool[(start + i) % pool.length]);
  });
  return { posts: picked, rest: { day, paper, fresh: news.length > 0 } };
}
