import { expect, test } from 'vitest';
import { postedAgo } from './postedAgo';

const at = '2026-12-30T22:00:00+00:00';
const after = (minutes: number) => Date.parse(at) + minutes * 60000;

test('기사가 나온 지 얼마나 됐는지 보여 준다', () => {
  expect(postedAgo(at, '2026-12-31', after(0))).toBe('방금 전');
  expect(postedAgo(at, '2026-12-31', after(3))).toBe('3분 전');
  expect(postedAgo(at, '2026-12-31', after(14 * 60 + 50))).toBe('14시간 전');
});

test('하루가 지났거나 시각을 모르면 날짜로 쓴다', () => {
  expect(postedAgo(at, '2026-12-31', after(24 * 60))).toBe('12월 31일');
  expect(postedAgo(null, '2026-12-31', after(5))).toBe('12월 31일');
  expect(postedAgo(at, '2026-12-31', null)).toBe('12월 31일');
});

test("'0시간 전'은 나오지 않는다", () => {
  expect(postedAgo(at, '2026-12-31', after(-2))).toBe('방금 전');
  for (let m = 1; m < 60; m++) expect(postedAgo(at, '2026-12-31', after(m))).toBe(`${m}분 전`);
  expect(postedAgo(at, '2026-12-31', after(60))).toBe('1시간 전');
  expect(postedAgo(at, '2026-12-31', after(24 * 60 - 1))).toBe('23시간 전');
});
