import { expect, test } from 'vitest';
import { curations } from '../data/curations';
import type { CurationProfile } from './curationProfile';
import { hasTopicFilter, matchesProfile, yearGap } from './topicFilter';

const empty: CurationProfile = { interests: [], born: null, home: null, team: null };
const pick = (part: Partial<CurationProfile>) => curations.filter(item => matchesProfile(item, { ...empty, ...part })).map(item => item.id);

test('고른 관심사의 주제만 남긴다', () => {
  expect(pick({ interests: ['ramen', 'books'] }).sort()).toEqual(['cur-books', 'cur-ramen']);
  expect(pick({ interests: ['seoul'] })).toEqual(['cur-seoul']);
});
test('고향을 고르면 그 지역 주제가 더해진다', () => {
  expect(pick({ interests: ['ramen'], home: 'busan' })).toEqual(expect.arrayContaining(['cur-ramen', 'cur-busan']));
  expect(pick({ home: 'etc' })).toEqual([]);
});
test('구단을 고르면 다른 구단은 빠진다', () => {
  const all = curations.filter(item => item.interest === 'baseball').length;
  expect(pick({ interests: ['baseball'] })).toHaveLength(all);
  const teams = curations.filter(item => pick({ interests: ['baseball'], team: 'lg' }).includes(item.id) && item.team).map(item => item.team);
  expect(teams).toEqual(['lg']);
});
test('검색 연도만으로는 거르지 않는다', () => {
  expect(hasTopicFilter({ ...empty, year: 1988 })).toBe(false);
  expect(hasTopicFilter({ ...empty, home: 'busan' })).toBe(true);
});
test('검색 연도와 가까운 지면이 있는 이야기일수록 차이가 작다', () => {
  const christmas = curations.find(item => item.id === 'cur-christmas')!;
  const ai = curations.find(item => item.id === 'cur-ai')!;
  expect(yearGap(christmas, 1965)).toBeLessThan(yearGap(ai, 1965));
  expect(yearGap(ai, null)).toBe(0);
});
