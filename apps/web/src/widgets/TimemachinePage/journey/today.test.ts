import { expect, test } from 'vitest';
import { buildArchive } from './archive';
import { isHeadline, issueFor, sameDay } from './today';

const card = (dateISO: string) => ({ id: dateISO, dateISO, title: dateISO, text: '', alt: '' });
const find = buildArchive([{ name: '생활', topic: '', title: '', cards: ['2006-01-03', '2006-12-27', '2006-12-30', '2006-12-31', '2005-12-30'].map(card) }]);
const featured = (query: string) => find(new URLSearchParams(query)).featured.map(item => item.dateISO);

test('고른 해의 같은 날짜를 구한다', () => {
  expect(sameDay(2006, '2026-12-30')).toBe('2006-12-30');
  expect(sameDay(2008, '2028-02-29')).toBe('2008-02-29');
  expect(sameDay(1989, '2028-02-29')).toBe('1989-02-28');
});
test('신문이 없는 날은 그해 안에서 가까운 신문을 고른다', () => {
  expect(issueFor('2006-12-30')).toBe('2006-12-30');
  expect(issueFor('2006-12-31')).toBe('2006-12-30');
  expect(issueFor('1988-03-05')).toBe('1988-08-01');
  expect(issueFor('1960-03-05')).toBe('1960-08-01');
});
test('그해 카드가 한 장뿐이어도 가까운 날짜로 두 장을 채운다', () => {
  expect(featured('focus=2005&day=2005-12-30')).toEqual(['2005-12-30', '2006-01-03']);
});
test('카드가 없는 해는 가장 가까운 날짜의 카드를 고른다', () => {
  expect(featured('focus=2010&day=2010-01-01')).toEqual(['2006-12-31', '2006-12-30']);
});
test('시세표 이름은 기사 제목으로 쓰지 않는다', () => {
  expect(['[MARKET INDEX]', '[오늘의 증시]', '주요 경제지표', '[사설] 금리 올려야', '현대차 "미달"'].map(isHeadline)).toEqual([false, false, false, true, true]);
});
test('같은 날짜 카드가 먼저, 없으면 가까운 날짜 카드가 나오고 날마다 바뀐다', () => {
  expect(featured('focus=2006&day=2006-12-30')).toEqual(['2006-12-30', '2006-12-31']);
  expect(featured('focus=2006&day=2006-12-28')).toEqual(['2006-12-27', '2006-12-30']);
  expect(featured('focus=2006&day=2006-01-01')[0]).toBe('2006-01-03');
  expect(() => featured('focus=2006&day=abc')).toThrow(RangeError);
});
