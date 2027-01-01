import { expect,it } from 'vitest';
import snapshot from './usdDaily.json';
import { compareExchange,dollarHistory,exchangeHistory } from './exchangeHistory';

const today='2027-01-01';
const first={date:'2026-12-24',value:826.79};
const last={date:'2026-12-31',value:821.87};
const raw={date:last.date,now:last.value,series:[last,first,first,{date:'2027-01-01',value:800},{date:'2026-12-30',value:0}]};

it('같은 날짜 중복과 잘못된 가격 및 기준일 이후 자료를 제거한다',()=>{
  const q=exchangeHistory(raw,today)!;
  expect(q.series).toEqual([first,last]);
  expect(q.previous).toEqual(first);
  expect(compareExchange({quote:q,currency:'JPY',amount:10000,fee:0.5},7)).toMatchObject({total:82598,delta:-494});
  expect(compareExchange({quote:q,currency:'JPY',amount:10000,fee:0.5},30)).toBeNull();
});

it('원자료와 기준값이 충돌하거나 날짜가 오래되면 추이를 보류한다',()=>{
  expect(exchangeHistory({...raw,now:810},today)?.series).toBeUndefined();
  expect(exchangeHistory(raw,'2027-01-08')).toBeNull();
  expect(exchangeHistory(raw,'2026-12-30')).toBeNull();
  expect(compareExchange({quote:exchangeHistory({...raw,series:[{date:'2026-12-01',value:810},last]},today)!,currency:'JPY',amount:10000,fee:0},30)).toBeNull();
});

const market={fxDate:last.date,fx:1334.8,fxPrevDate:'2026-12-30',fxPrev:1332.8};
it('달러는 1달러 단위로 양쪽 비용에 같은 수수료를 적용한다',()=>{
  const quote=dollarHistory(market,today,[{date:first.date,value:1338.2},{date:market.fxPrevDate,value:market.fxPrev}])!;
  expect(compareExchange({quote,currency:'USD',amount:500,fee:1},7)).toMatchObject({total:674074,delta:-1717});
});
it('기준일 또는 직전 관측값이 다르거나 중간 고시일이 빠지면 그래프를 생략한다',()=>{
  const prev={date:market.fxPrevDate,value:market.fxPrev};
  expect(dollarHistory(market,today,[prev,{date:last.date,value:1300}])).toBeNull();
  expect(dollarHistory(market,today,[{...prev,value:1300}])).toBeNull();
  expect(dollarHistory(market,today,[{...prev,date:first.date}])).toBeNull();
});
it('저장한 한국은행 시계열은 90일 비교가 가능해야 한다',()=>{
  const end=snapshot.at(-1)!;
  const previous=snapshot.at(-2)!;
  const quote=dollarHistory({fx:end.value,fxDate:end.date,fxPrev:previous.value,fxPrevDate:previous.date},end.date,snapshot)!;
  expect(compareExchange({quote,currency:'USD',amount:500,fee:0},90)?.points).toEqual(snapshot);
});
