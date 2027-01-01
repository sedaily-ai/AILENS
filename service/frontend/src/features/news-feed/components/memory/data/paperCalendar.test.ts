import { expect, it } from 'vitest';
import { nearestPaper, previousPaper } from './paperCalendar';

it('신문이 있는 날은 그날, 일요일은 전날 지면을 고른다', () => {
  expect(nearestPaper('2006-12-30')).toBe('2006-12-30');
  expect(nearestPaper('2006-12-31')).toBe('2006-12-30');
});
it('창간 전과 휴간 기간에는 대신할 지면이 없다', () => {
  expect(nearestPaper('1950-01-01')).toBeNull();
  expect(nearestPaper('1985-06-01')).toBeNull();
});
it('보관 목록 뒤의 날짜는 바꾸지 않는다', () => {
  expect(nearestPaper('2099-01-04')).toBe('2099-01-04');
});
it('직전 발행일은 뒤의 날짜를 고르지 않는다', () => {
  expect(previousPaper('2006-12-30')).toBe('2006-12-30');
  expect(previousPaper('2006-12-31')).toBe('2006-12-30');
  expect(previousPaper('2006-01-30')).toBe('2006-01-28');
  expect(previousPaper('1985-06-01')).toBeNull();
});
