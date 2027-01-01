import { dollarHistory } from './exchangeHistory';
import { todayKST } from './travel/trip';
import usdDaily from './usdDaily.json';
import { earnings } from './earnings';
import type { Conditions } from '@/widgets/LivingDashboard/TopicContext';
import type { Edition, Summary, Topic } from './reports';

export const measures = {profit:'영업이익 증가율',revenue:'매출 증가율',disclosure:'주요 공시'};
const won = (n:number)=>Math.round(n).toLocaleString('ko-KR')+'원';
const missing = '자료 확인 전';

export function choiceReport(topic:Topic,c:Conditions,yen:Edition['yen']=null):Summary|undefined {
  if(topic==='stocks' && c.stockCode && c.stockMetric){
    const stock=c.companies?.[c.stockCode];
    const field=c.stockMetric;
    const company=stock?.company || c.stockCode;
    const facts=stock?earnings(c.stockCode,stock):undefined;
    const label=company+' '+measures[field];
    if(field==='disclosure'){
      const count=stock?.filings?.main;
      const covered=c.coverage?.days;
      return {earnings:facts,title:company+' 공시',label,query:company+' 공시',rows:[],
        value:covered && count!=null ? count+'건' : missing,
        note:'보관 기간에 집계한 주요 공시입니다. 종속회사 공시는 제외합니다.',
        source:'금융감독원 DART'+(covered?' · '+c.coverage?.to+' 기준 '+covered+'일':'')};
    }
    const amount=field==='profit'?stock?.operatingProfitChange:stock?.revenueChange;
    const rows=facts?[
      ['매출',facts.revenue+' · '+facts.revenueChange],
      ['영업이익',facts.profit+' · '+facts.profitChange],
      ['영업이익률',facts.margin]
    ]:[];
    return {snapshot:facts?.period && stock && amount!=null && Number.isFinite(amount)
      ? {key:c.stockCode+'-'+field,date:stock.quarter,amount,unit:'%'} : undefined,
      earnings:facts,title:company+' 실적',label,query:company+' 실적',rows,
      value:amount==null || !Number.isFinite(amount)?missing:amount+'%',
      note:'전년 같은 분기와 비교한 연결 실적 증감률입니다.'+(facts?.derived?' 연간 실적에서 3분기 누적치를 뺀 값입니다.':''),
      source:[facts?.period,'금융감독원 DART'].filter(Boolean).join(' · ')};
  }
  if(topic==='wallet' && c.basket && Object.keys(c.basket).length){
    const {lines,total,unavailable,dates,previous,comparisonText}=basketSummary(c.groceries,c.basket);
    const delta=previous ? lines.reduce((sum,line)=>sum+(line.delta??0),0) : 0;
    return {snapshot:!unavailable && lines[0]?.regday && lines.every(x=>x.regday===lines[0].regday)
      ? {key:JSON.stringify(lines.map(x=>[x.id,x.unit,x.count]).sort()),date:lines[0].regday,amount:Math.round(total),unit:'원'} : undefined,
      change:previous?{delta,label:signed(delta),basis:lines[0].prevRegday+' 대비'}:undefined,
      highlight:delta?'장보기 예상 비용은 '+lines[0].prevRegday+'보다 '+won(Math.abs(delta))+(delta>0?' 늘었습니다.':' 줄었습니다.'):undefined,
      title:'내 장바구니',label:'장보기 예상 비용 · '+Object.keys(c.basket).length+'품목',
      query:lines.map(line=>line.name).slice(0,2).join(' ')+' 가격',
      value:unavailable?missing:won(total),
      note:unavailable?'일부 품목의 가격을 확인하지 못해 전체 합계를 보류했어요.':comparisonText,
      source:[dates,'KAMIS 서울 소매가격'].filter(Boolean).join(' · '),
      rows:lines.map(x=>[x.name+' '+x.unit+' × '+x.count,won(x.subtotal)+(previous ? ' ('+signed(x.delta!)+')' : '')])};
  }
  if(topic==='exchange' && c.exchangeFeeRate!=null){
    const japan=c.currency==='JPY';
    const amount=japan?c.yenAmount:c.dollars;
    if(!amount) return;
    const unit=japan?'엔':'달러';
    const rate=japan?yen?.now:c.fx?.fx;
    const date=japan?yen?.date:c.fx?.fxDate;
    const before=japan?yen?.previous?.value:c.fx?.fxPrev;
    const prevDate=japan?yen?.previous?.date:c.fx?.fxPrevDate;
    const factor=amount/(japan?100:1)*(1+c.exchangeFeeRate/100);
    const delta=rate && before && before>0 && prevDate && date && prevDate<date
      ? Math.round(rate*factor)-Math.round(before*factor) : null;
    const change=delta!=null?prevDate+' 대비 '+signed(delta)+' · ':'';
    const highlight=delta?amount.toLocaleString('ko-KR')+unit+' 환전 비용은 '+prevDate+'보다 '+won(Math.abs(delta))+(delta>0?' 늘었습니다.':' 줄었습니다.'):undefined;
    const quote=japan?yen:dollarHistory(c.fx,todayKST(),usdDaily);
    return {snapshot:rate && date && rate>0 ? {key:JSON.stringify([unit,amount,c.exchangeFeeRate]),date,amount:Math.round(rate*factor),unit:'원'} : undefined,
      trend:quote?.series?{quote,amount,fee:c.exchangeFeeRate,currency:japan?'JPY':'USD'}:undefined,
      change:delta===null?undefined:{delta,label:signed(delta),basis:prevDate+' 대비'},
      highlight,currency:japan?'JPY':'USD',title:japan?'엔화 환전':'달러 환전',
      label:amount.toLocaleString('ko-KR')+unit+' 매수 예상 비용',query:'원·'+unit+' 환율',rows:[],
      value:rate?won(rate*factor):missing,
      note:rate?change+(japan?'100엔':'1달러')+'당 '+rate.toLocaleString('ko-KR')+'원에 추가 수수료 '+c.exchangeFeeRate+'%를 반영한 예시입니다.':'최근 환율을 확인하지 못했어요.',
      source:[date,'한국은행 ECOS 매매기준율'].filter(Boolean).join(' · ')};
  }
}

export const validPrice = (value?:number|null):value is number =>
  typeof value==='number' && Number.isFinite(value) && value>0;

function signed(delta:number) {
  return delta===0 ? '변동 없음' : (delta>0?'+':'−')+won(Math.abs(delta));
}

function compare(label:string,total:number,before:number) {
  const delta=total-before;
  const pct=Math.abs(delta/before*100);
  const percent=pct<0.05?'0.1% 미만':pct.toFixed(1)+'%';
  return label+' '+won(before)+' 대비 '+signed(delta)+(delta?' ('+percent+(delta>0?' 상승':' 하락')+')':'');
}

export function basketSummary(items:Conditions['groceries'],basket:Record<string,number>) {
  const lines=(items??[]).flatMap(item=>{
    const count=basket[item.id];
    if(!Number.isInteger(count) || count<1 || count>100 || !validPrice(item.price)) return [];
    const delta=validPrice(item.prevPrice)?(item.price-item.prevPrice)*count:null;
    return [{...item,count,subtotal:item.price*count,delta}];
  });
  const dates=Array.from(new Set(lines.map(x=>x.regday))).sort();
  const total=lines.reduce((sum,x)=>sum+x.subtotal,0);
  const unavailable=Object.keys(basket).length-lines.length;
  // Compare exactly the same quantities on a common survey date.
  const complete=!unavailable && dates.length===1 && !!dates[0];
  const prevDate=lines[0]?.prevRegday;
  const previous=complete && prevDate && prevDate<dates[0] &&
    lines.every(x=>x.prevRegday===prevDate && x.delta!==null)
    ? compare('이전 조사일 '+prevDate,total,lines.reduce((sum,x)=>sum+x.prevPrice!*x.count,0)) : null;
  const annual=complete && lines.every(x=>validPrice(x.yearAgoPrice))
    ? compare('1년 전',total,lines.reduce((sum,x)=>sum+x.yearAgoPrice!*x.count,0)) : null;
  const comparisonText=[previous??'이전 조사일 비교 불가',annual??'1년 전 비교 불가'].join(' · ');
  return {lines,total,unavailable,previous,comparisonText,
    dates:dates.length>1?dates[0]+' ~ '+dates[dates.length-1]:dates[0]};
}
