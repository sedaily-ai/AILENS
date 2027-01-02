import { expect, test } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { homeEdition } from './homeEdition';

const sections = ['전체', '증권', '산업', '시그널'];
const issue = (date: string) => sections.flatMap((paper_section) => [0, 1, 2, 3].map((display_order) => ({ id: `${date}-${paper_section}-${display_order}`, date, paper_section, display_order }) as unknown as CmsLens));
// 12/27은 일요일, 12/26(토)은 휴간.
const posts = ['2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22'].flatMap(issue);
const at = (kst: string) => new Date(kst + ':00+09:00');
const ids = (list: CmsLens[]) => list.map((p) => p.id);

test('지면이 있는 날은 그날 지면을 싣는다', () => {
  const home = homeEdition(posts, at('2026-12-25T09:00'));
  expect(home.rest).toBeNull();
  expect(new Set(home.posts.map((p) => p.date))).toEqual(new Set(['2026-12-25']));
});

test('새 지면이 올라오기 전 아침에는 어제 지면을 그대로 둔다', () => {
  expect(homeEdition(posts, at('2026-12-26T07:30')).rest).toBeNull();
});

test('휴간일에도 표시 날짜와 각 면의 기사 날짜가 일치한다', () => {
  for (const time of ['2026-12-26T12:00', '2026-12-27T00:10']) {
    const home = homeEdition(posts, at(time));
    expect(home.rest?.paper).toBe('2026-12-25');
    expect(ids(home.posts)).toEqual(ids(issue('2026-12-25')));
  }
});

test('월요일 아침에는 새 지면이 올라올 때까지 일요일 화면을 둔다', () => {
  expect(homeEdition(posts, at('2026-12-28T06:00'))).toEqual(homeEdition(posts, at('2026-12-27T20:00')));
  expect(homeEdition([...issue('2026-12-28'), ...posts], at('2026-12-28T07:10')).rest).toBeNull();
});

test('쉬는 날 일반 기사가 올라오면 종합 면에 먼저 싣는다', () => {
  const news = [1, 2].map((n) => ({ id: 'n' + n, date: '2026-12-27', paper_section: null }) as unknown as CmsLens);
  const home = homeEdition([...news, ...posts], at('2026-12-27T15:00'));
  expect(home.rest?.fresh).toBe(true);
  expect(ids(home.posts.filter((p) => p.paper_section === '전체'))).toEqual(['n1', 'n2']);
});

test('1월 1일자 13건에 12월 31일 기사를 보충하지 않는다', () => {
  const latest = issue('2027-01-01').filter(p => p.display_order! < [3,4,4,2][sections.indexOf(p.paper_section!)]);
  const input = [...issue('2026-12-31'), ...latest];
  for (const day of ['01','02','03']) {
    const home = homeEdition(input, at('2027-01-' + day + 'T13:00'));
    expect(ids(home.posts)).toEqual(ids(latest));
  }
});
