import { expect, test } from 'vitest';
import { MOMENTS } from './moments';
import { skyAtHour } from './skyClock';

test('시간대가 바뀌는 시각에 하늘이 바뀐다', () => {
  expect([0, 4, 5, 10, 11, 16, 17, 19, 20, 23].map(skyAtHour)).toEqual([
    'bed', 'bed', 'walk', 'walk', 'lunch', 'lunch', 'commute-home', 'commute-home', 'bed', 'bed',
  ]);
});

test('모든 시각이 실제로 있는 하늘을 가리킨다', () => {
  const ids = MOMENTS.map((m) => m.id);
  for (let h = 0; h < 24; h += 1) expect(ids).toContain(skyAtHour(h));
});
