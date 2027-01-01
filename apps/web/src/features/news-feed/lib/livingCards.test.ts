import { describe, expect, it } from 'vitest';
import { LIVING_CARDS, reading, chartPoints, basketOf, profitOf } from './livingCards';

describe('홈 생활경제', () => {
  const yen = { observed:'2026-12-24', value:'826.79', context:'최근 1년', position:7 };
  it('개인 금액과 기사 번호 없이 상세로 연결한다', () => {
    expect(LIVING_CARDS.map(c=>c.href)).toEqual([
      '/mylens?topic=fx&card=fx-jpy&from=ailens',
      '/mylens/yellowtail',
    ]);
  });
  it('실패한 항목만 비우고 새 키에도 같은 형식을 쓴다', () => {
    expect(reading(null,'yen')).toBeNull();
    expect(reading({yen},'yellowtail')).toBeNull();
    expect(reading({newCard:yen},'newCard')).toMatchObject(yen);
  });
  it('관측일 오류와 유효하지 않은 값은 표시하지 않는다', () => {
    for (const invalid of [{observed:'2026-02-30'}, {through:'2026-12-23'}, {position:101}, {value:'NaN'}, {value:0}])
      expect(reading({yen:{...yen,...invalid}},'yen')).toBeNull();
  });
  it('미관측일에 가격을 만들지 않는다', () => {
    const fish = { observed:null, value:null, through:'2026-12-27',context:'미관측' };
    expect(reading({fish},'fish')).toEqual(fish);
  });
});

it('시계열 순서와 마지막 관측값을 확인하고 결측을 유지한다', () => {
  const series = Array.from({length:14}, (_,i)=>({date:'2026-12-'+(i+10),value:i===12?43000:null}));
  const row = {series,value:'43,000',observed:'2026-12-22',through:'2026-12-23',context:'test'};
  expect(chartPoints(row,'bars')).toEqual(series);
  expect(chartPoints({...row,value:'41,000'},'bars')).toEqual([]);
  expect(chartPoints({...row,series:series.slice(1)},'bars')).toEqual([]);
  expect(chartPoints(row,'line')).toEqual([]);
  const line = series.slice(0,-1).map(p=>({...p,value:43000}));
  expect(chartPoints({...row,series:line},'line')).toEqual(line);
  expect(chartPoints({...row,series:[line[0],...line]},'line')).toEqual([]);
});

it('세 번째 칸은 회사 이름이 있는 실적과 값이 온전한 장바구니만 읽는다', () => {
  const profit = { company: '카카오', change: 5, year: 2026, quarter: 4, amounts: null, filed: '2027-02-07' };
  expect(profitOf({ profit })?.company).toBe('카카오');
  expect(profitOf({ profit: { ...profit, company: undefined } })).toBeNull();
  const basket = { name: '애호박', unit: '1개', date: '2026-12-30', price: 3463, before: 1920, change: 80.4 };
  expect(basketOf({ basket })).toEqual(basket);
  expect(basketOf({ basket: { ...basket, before: 0 } })).toBeNull();
  expect(basketOf({ basket: { ...basket, date: '어제' } })).toBeNull();
  expect(basketOf(null)).toBeNull();
});
