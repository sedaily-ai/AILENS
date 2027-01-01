import { expect, it } from 'vitest';
import { observations, districts } from './observations';

it('관측 기준이 없는 수치와 지연 상태는 제외하고 0%는 보존한다', () => {
  const interest = { baseMonth: '2026-11', baseRate: 0, ecosPrev: 2, ecosPrevMonth: '2026-10' };
  const ok = { interest, states: { interest: 'live' } };
  expect(observations('base-rate', ok)[0]).toMatchObject({ value: '0%', basis: '2026-11' });
  expect(observations('base-rate', { interest })).toEqual([]);
  expect(observations('mortgage', ok)).toEqual([]);
  expect(observations('usd-krw', { states: { market: 'live' }, market: { fxDate: '2026-02-30', fx: 1000 } })).toEqual([]);
});

it('지역 목록과 유가는 유효한 공개 자료만 사용한다', () => {
  expect(districts({ guCodes: { 강남구: '11680', 가구: '../ui', 나구: '00001' } })).toEqual([{ name: '강남구', code: '11680' }]);
  const fuel = { gu: '강남구', product: '보통휘발유', price: 1500, fetchedAt: '2026-12-01T00:00:00Z' };
  expect(observations('fuel', { fuel: { ...fuel, stale: true } })).toEqual([]);
  expect(observations('fuel', { fuel: { ...fuel, stale: false } })[0].value).toBe('1,500원/L');
});

it('영업적자도 표시하고 원공시 없는 항목은 제외한다', () => {
  const row = { company: '가', op: -1000, quarter: '2026Q3', rcept: '20261116000001', operatingProfitChange: -130 };
  const rows = observations('earnings', { states: { stock: 'live' }, stocks: { '001': row, '002': { ...row, rcept: 'oops' } } });
  expect(rows).toHaveLength(1);
  expect(rows[0].link).toContain(row.rcept);
  expect(rows[0].value).toBe('-1,000원');
});
