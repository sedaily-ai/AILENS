import { expect, it } from 'vitest';
import { indicators } from './publicIndicators';

const usd = indicators.find(indicator => indicator.slug === 'usd-krw')!.match;
it.each(['두나무 원화코인 출시', '원화결제', '구매 전환율', '원·엔 환율 920원', '달러 원유 거래', '법원엔'])('%s에 달러 지표를 붙이지 않는다', title => {
  expect(usd.test(title)).toBe(false);
});
it.each(['원·달러 환율', '원/달러', '달러·원 환율', '원화 약세', '원달러 상승', '환율 1,420원'])('%s에 달러 지표를 연결한다', title => {
  expect(usd.test(title)).toBe(true);
});
