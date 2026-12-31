import { expect, test } from 'vitest';
import { randomIssueDay, randomIssueMonth } from './randomIssue';

test('보관본이 있는 달만 고른다', () => {
  expect(randomIssueMonth('2026-12-31', 0)).toEqual({ year: 1990, month: 1 });
  expect(randomIssueMonth('2026-12-31', 0.999999)).toEqual({ year: 2026, month: 9 });
  expect(randomIssueMonth('2027-01-02', 0.999999)).toEqual({ year: 2026, month: 10 });
});

test('신문이 나온 날만 고르고, 목록이 없으면 일요일을 피한다', () => {
  const issues = ['1994-03-02', '1994-03-08'];
  expect([0, 0.4, 0.6, 0.99].map((r) => randomIssueDay({ year: 1994, month: 3 }, issues, r))).toEqual([issues[0], issues[0], issues[1], issues[1]]);
  for (let r = 0; r < 1; r += 0.02) {
    const day = randomIssueDay({ year: 2024, month: 2 }, [], r);
    expect(day).toMatch(/^2024-02-[0-2]\d$/);
    expect(new Date(day).getUTCDay()).not.toBe(0);
  }
});
