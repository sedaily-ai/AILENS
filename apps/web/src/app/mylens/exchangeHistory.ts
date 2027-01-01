import { day, validQuote, type Quote } from './travel/trip';

type Point = {date:string;value:number};
export type ExchangeHistory = Quote & {previous?:Point; series?:Point[]};

export function exchangeHistory(raw:unknown,today:string):ExchangeHistory|null {
  if (!validQuote(raw,today) || day(today)-day(raw.date)>7) return null;
  const {date,now}=raw;
  const data=(raw as {series?:unknown}).series;
  if (!Array.isArray(data)) return {date,now};
  const values=new Map<string,number>();
  for (const p of data) {
    if (typeof p?.date!=='string' || !(day(p.date)<=day(date)) || !Number.isFinite(p.value) || p.value<=0) continue;
    if (values.has(p.date) && values.get(p.date)!==p.value) return {date,now};
    values.set(p.date,p.value);
  }
  if (values.has(date) && values.get(date)!==now) return {date,now};
  values.set(date,now);
  const series=Array.from(values,([date,value])=>({date,value})).sort((a,b)=>a.date.localeCompare(b.date));
  return {date,now,previous:series.at(-2),series:series.filter(p=>day(date)-day(p.date)<=90)};
}

export type ExchangeInput = {currency:'USD'|'JPY';amount:number;fee:number;quote:ExchangeHistory};

export function compareExchange({quote,currency,amount,fee}:ExchangeInput,days:number) {
  const from=day(quote.date)-days;
  const points=quote.series?.filter(p=>day(p.date)>=from) ?? [];
  if (points.length<2 || day(points[0].date)-from>4 ||
    points.some((p,i)=>i>0 && day(p.date)-day(points[i-1].date)>7)) return null;
  const factor=amount/(currency==='JPY'?100:1)*(1+fee/100);
  const cost=(rate:number)=>Math.round(rate*factor);
  const values=points.map(p=>p.value);
  return {points,low:Math.min(...values),high:Math.max(...values),
    total:cost(quote.now),delta:cost(quote.now)-cost(values[0])};
}

type Market={fx:number;fxDate:string;fxPrev?:number;fxPrevDate?:string;fxSeries?:Point[]};

// 일별 자료가 직전 고시일까지 이어져야 한다. 비어 있는 중간 날짜는 추정하지 않는다.
export function dollarHistory(market:Market|undefined,today:string,snapshot:Point[]) {
  if (!market?.fxPrevDate || !market.fxPrev || market.fxPrevDate>=market.fxDate) return null;
  const series=Array.isArray(market.fxSeries) ? market.fxSeries : snapshot;
  const quote=exchangeHistory({date:market.fxDate,now:market.fx,series},today);
  if (!quote?.series || quote.previous?.date!==market.fxPrevDate || quote.previous.value!==market.fxPrev) return null;
  return quote;
}
