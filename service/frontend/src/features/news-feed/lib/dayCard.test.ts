import { expect, test } from 'vitest';
import { dayCardLabel } from './dayCard';

test('그날 기사일 때만 20년 전 오늘이라고 한다', () => {
  expect(dayCardLabel('2006-12-30', '2006-12-30')).toBe('20년 전 오늘');
  expect(dayCardLabel('2006-12-31', '2006-12-30')).toBe('20년 전 이맘때');
  expect(dayCardLabel('2007-01-02', '2006-12-30')).toBe('가까운 해의 기록');
});
