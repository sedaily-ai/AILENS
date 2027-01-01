import { expect, it, test } from 'vitest';
import { MOMENTS } from './moments';
import { skyAtHour, skyNow, sunTimes } from './skyClock';

test('시간대가 바뀌는 시각에 하늘이 바뀐다', () => {
  expect([0, 4, 5, 10, 11, 16, 17, 19, 20, 23].map(skyAtHour)).toEqual([
    'bed', 'bed', 'walk', 'walk', 'lunch', 'lunch', 'commute-home', 'commute-home', 'bed', 'bed',
  ]);
});

test('모든 시각이 실제로 있는 하늘을 가리킨다', () => {
  const ids = MOMENTS.map((m) => m.id);
  for (let h = 0; h < 24; h += 1) expect(ids).toContain(skyAtHour(h));
});

it('해는 왼쪽에서 떠 오른쪽으로 지고, 밤에는 달이 같은 길을 간다', () => {
  const at = (h: number, m = 0) => skyNow(new Date(2026, 11, 31, h, m));
  expect(at(8).sun!.x).toBeLessThan(-0.9);
  expect(at(12, 36).sun!.y).toBeGreaterThan(0.99);
  expect(at(17).sun!.x).toBeGreaterThan(0.9);
  expect(at(12).moon).toBeNull();
  expect(at(19).moon!.x).toBeLessThan(-0.9);
  expect(at(6).moon!.x).toBeGreaterThan(0.9);
  expect(at(0, 30).sun).toBeNull();
});
it('하루 내내 1분 사이에 하늘 수치가 튀지 않는다', () => {
  for (const month of [0, 5]) for (let m = 1; m < 1440; m += 1) {
    const [a, b] = [m - 1, m].map((v) => skyNow(new Date(2026, month, 21, 0, v)));
    expect(Math.abs(Number(a.vars['--sky-st']) - Number(b.vars['--sky-st']))).toBeLessThan(0.02);
    expect(Math.abs(Number(a.vars['--sky-cl']) - Number(b.vars['--sky-cl']))).toBeLessThan(0.02);
    expect(Boolean(b.sun) !== Boolean(b.moon)).toBe(true);
  }
});
it('해 뜨는 시각은 겨울에 늦고 여름에 이르다', () => {
  expect(sunTimes(new Date(2026, 11, 21)).rise).toBeCloseTo(7.78, 1);
  expect(sunTimes(new Date(2026, 5, 21)).rise).toBeCloseTo(5.18, 1);
});
