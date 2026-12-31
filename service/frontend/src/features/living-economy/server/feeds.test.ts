import { afterEach, expect, it, vi } from 'vitest';
import { fetchFeed, getYellowtail, profitNumber } from './feeds';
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
  const live = (row: object) => ({ stocks: { '035420': { quarter: '2026Q3', op: 80, operatingProfitChange: -20, ...row } } });
  expect(profitNumber(live({}))).toEqual({ change: -20, year: 2026, quarter: 3, amounts: [100, 80] });
  expect(profitNumber(live({ op: -5 }))?.amounts).toBeNull();
  expect(profitNumber(live({ operatingProfitChange: null }))).toBeNull();
  expect(profitNumber(live({ quarter: null }))).toBeNull();
  expect(profitNumber(null)).toBeNull();
});
