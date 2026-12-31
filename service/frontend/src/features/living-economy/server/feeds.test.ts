import { afterEach, expect, it, vi } from 'vitest';
import { fetchFeed, freshBasket, freshProfit, getYellowtail, profitNumber } from './feeds';
import { fishStory, recentWindow } from '../yellowtail/validate';

afterEach(() => vi.unstubAllGlobals());

it('서울 구 코드 외 임의 주소를 전달하지 않는다', async () => {
  const request = vi.fn(async () => Response.json({}));
  vi.stubGlobal('fetch', request);
  expect(await fetchFeed('town', '../me')).toBeNull();
  expect(request).not.toHaveBeenCalled();
  await fetchFeed('town', '11680');
  expect(request).toHaveBeenCalledWith(
    new URL('https://my.sedaily.ai/api/v4/town?gu=11680'),
    expect.objectContaining({ credentials: 'omit', redirect: 'error' }),
  );
});
it('수집 실패 또는 형식 오류를 가격이나 기사 링크로 바꾸지 않는다', async () => {
  vi.stubGlobal('fetch', async () => new Response('<html></html>'));
  expect((await getYellowtail()).recent).toEqual([]);
  expect(recentWindow({ '20261224': [100, 1] })).toEqual([]);
  expect(fishStory({ title: '방어', href: 'https://www.sedaily.com.example.org/story' })).toBeNull();
});
it('오늘의 숫자는 비교할 수 있는 값만 금액으로 바꾼다', () => {
  const live = (row: object) => ({ quarter: '2026Q3', op: 80, operatingProfitChange: -20, ...row });
  expect(profitNumber(live({}))).toEqual({ change: -20, year: 2026, quarter: 3, amounts: [100, 80] });
  expect(profitNumber(live({ rcept: '20261113001140' }))?.filed).toBe('2026-11-13');
  expect(profitNumber(live({ rcept: '없음' }))?.filed).toBeUndefined();
  expect(profitNumber(live({ op: -5 }))?.amounts).toBeNull();
  expect(profitNumber(live({ operatingProfitChange: null }))).toBeNull();
  expect(profitNumber(live({ quarter: null }))).toBeNull();
  expect(profitNumber(null)).toBeNull();
});
it('실적은 공시한 지 7일 안일 때만, 가장 새 것을 쓴다', () => {
  const row = (company: string, rcept: string) => ({ company, quarter: '2026Q4', op: 80, operatingProfitChange: 5, rcept });
  const live = { stocks: { a: row('NAVER', '20270205000001'), b: row('카카오', '20270207000001') } };
  expect(freshProfit(live, '2027-02-08')?.company).toBe('카카오');
  expect(freshProfit(live, '2027-02-14')?.company).toBe('카카오');
  expect(freshProfit(live, '2027-02-15')).toBeNull();
  expect(freshProfit({ stocks: { a: row('NAVER', '20261113001140') } }, '2027-01-01')).toBeNull();
});
it('장바구니는 최근 조사분에서 1년 전보다 가장 크게 바뀐 품목을 쓴다', () => {
  const item = (name: string, price: number, yearAgoPrice: number | null, regday = '2026-12-30') => ({ name, unit: '1개', regday, price, yearAgoPrice });
  const live = { basket: { items: [item('배추', 3189, 4654), item('애호박', 3463, 1920), item('무', 9000, 100, '2026-12-01'), item('감', 100, null)] } };
  expect(freshBasket(live, '2027-01-01')).toEqual({ name: '애호박', unit: '1개', date: '2026-12-30', price: 3463, before: 1920, change: 80.4 });
  expect(freshBasket(live, '2027-01-20')).toBeNull();
  expect(freshBasket(null, '2027-01-01')).toBeNull();
});
