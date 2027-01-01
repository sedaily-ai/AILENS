import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarMonth } from '../src/features/discover/calendar.ts';
import { buildLatest } from '../src/features/home/model.ts';

test('신정은 금요일에 시작하고 연말과 다음 달로 이동한다', () => {
  const month = calendarMonth('2027-01-01');
  assert.equal(month.offset, 5);
  assert.equal(month.previous, '2026-12-31');
  assert.equal(month.next, '2027-02-01');
  assert.equal(month.days.at(-1), '2027-01-31');
});

test('윤년과 평년의 2월을 구분한다', () => {
  assert.equal(calendarMonth('2028-02-01').days.length, 29);
  assert.equal(calendarMonth('2027-02-01').days.length, 28);
});

test('휴간일에는 지면 구분이 없는 기사도 포함하고 채널 중복을 제거한다', () => {
  const date = '2027-01-01';
  const online = { id: 'a', headline: '온라인 기사', date };
  const letters = ['a','b'].map(id => ({ id, headline: '기사', publish_date: date }));
  assert.deepEqual(buildLatest(letters, [online]).map(item => item.title), ['온라인 기사', '기사']);
});
