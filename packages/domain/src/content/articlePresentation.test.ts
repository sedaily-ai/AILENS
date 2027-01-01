import { expect, it } from 'vitest';
import { articleTimeKst, visualFormat } from './articlePresentation';

it('자정과 연도 경계를 한국 시간으로 계산한다', () => {
  expect(articleTimeKst('2026-12-31T15:00:00.186826Z')).toBe('2027.01.01 00:00');
  expect(articleTimeKst('2027-01-01T00:00:00+09:00')).toBe('2027.01.01 00:00');
  expect(articleTimeKst('invalid')).toBeNull();
  expect(articleTimeKst(null)).toBeNull();
});

it('실제 이미지 수로 형식을 구분한다', () => {
  expect(visualFormat(0).amount).toBe('준비 중');
  expect(visualFormat(1)).toEqual({ name: '카드뉴스', amount: '1장' });
  expect(visualFormat(8)).toEqual({ name: '웹툰', amount: '8컷' });
});
