import { extraFor, withChoice } from './collection';
import { expect, it } from 'vitest';
import { DATA } from '../../widgets/LivingDashboard/client/catalog.js';
import { topicReport, travelFacts, selectedFacts, topicMetrics, summarize, type Edition } from './reports';
import { emptyPlan, type Plan } from './travel/trip';
import tokyo from './travel/tokyo.json';
import { yenLetters } from './travel/letters';

const edition: Edition = {points:{}, tokyo, yen:null};
const plan: Plan = {...emptyPlan, start:'2027-01-27', end:'2027-01-30', companion:'friends'};

it('도쿄 3박에만 동행 조건에 맞는 중앙값을 제공한다', () => {
  const friends = summarize('travel',plan,edition);
  expect(friends.value).toBe('125,000엔');
  expect(friends.note).toContain('133명');
  expect(summarize('travel',{...plan,companion:'solo'},edition).value).toBe('100,000엔');
  for (const p of [emptyPlan,{...plan,end:'2027-01-29'}])
    expect(summarize('travel',p,edition).value).toBe('2,803엔');
});

it('지역과 자료 상태를 구분하고 환전한 금액은 비용에서 제외한다', () => {
  expect(summarize('travel',{...plan,city:'osaka'},edition).rows).toEqual([]);
  const quote = {now:850,date:'2027-01-01'};
  const basic = summarize('travel',{...plan,budget:'50000',exchanged:'20000'}, {points:{},yen:quote});
  expect(basic.rows).toEqual([['남은 환전 비용','255,000원']]);
  expect(summarize('town',plan,edition).value).toBe('조회 자료 없음');
});

it('기사와 경로가 모두 일치하는 엔화 레터만 연결한다', () => {
  const path='/international/2026/09/20/yen';
  const data={yen_letters:{letters:[{title:'엔화',path,article:'1'}]},articles:{'1':{card:'fx-jpy',article_path:path}},aliases:{yen:'1'}};
  expect(yenLetters(data)).toEqual([{title:'엔화',date:'2026.09.20',path}]);
  expect(yenLetters({...data,aliases:{}})).toEqual([]);
  expect(yenLetters(null)).toEqual([]);
});

it('경제 지표 전체를 주제에 한 번씩 연결하고 여행은 여행 리포트를 사용한다', () => {
  expect(topicMetrics.travel).toEqual([]);
  expect(topicMetrics.town).toEqual(['fuel','commute','parking']);
  expect(Object.values(topicMetrics).flat().sort()).toEqual(DATA.tiles.map(tile=>tile.id).sort());
});

it('도시와 공개 자료에 맞게 담을 수 있는 항목을 제한한다', () => {
  expect(travelFacts(plan,edition)).toHaveLength(6);
  expect(travelFacts(plan,{points:{},yen:null})).toHaveLength(4);
  expect(travelFacts({...plan,city:'osaka'},edition).map(f=>f.id)).toEqual(['yen','cost','rain']);
  expect(travelFacts({...plan,city:'seoul'},edition).map(f=>f.id)).toEqual(['yen','cost']);
});

it('먼저 담은 항목이 대표가 되고 선택한 나머지만 순서대로 표시된다', () => {
  const custom:Plan = {...plan,fields:['spend','fuji','food']};
  const summary = summarize('travel',custom,edition);
  expect(summary.value).toBe('125,000엔');
  expect(summary.rows).toEqual([['후지 5호 강수확률','단기 예보'],['도쿄 외식 물가','2,803엔']]);
  expect(selectedFacts({...custom,city:'kyoto'},edition)).toEqual([]);
});

it('생활권과 주거 지역을 분리하고 선택한 거래 유형만 집계한다', () => {
  const conditions = {
    district:'성동구',housingDistrict:'송파구',districts:[],housingDistricts:[],
    principal:300000000,currentRate:4,loanType:'fixed' as const,mode:'sale' as const,
    housing:{saleMedian:2010000000,saleMonth:'2026-10',saleCount:254},
  };
  const data = {conditions,metrics:[]};
  expect(topicReport('town',plan,edition,data).title).toContain('성동구');
  expect(topicReport('house',plan,edition,data)).toMatchObject({label:'송파구 아파트 매매 중위가격',value:'20억 1,000만원'});
  expect(topicReport('house',plan,edition,{metrics:[],conditions:{...conditions,mode:'rent'}}).value).toBe('자료 확인 전');
  expect(topicReport('house',plan,edition,{metrics:[],conditions:{...conditions,mode:'loan'}}).value).toBe('1,000,000원');
});

const settings = {
  district:'성동구',housingDistrict:'마포구',districts:[],housingDistricts:[],
  principal:300000000,currentRate:4,loanType:'fixed' as const,mode:'sale' as const,
};

it('기업을 바꾸면 해당 기업의 매출과 주요 공시를 각각 가져오고 0건과 미확인을 구별한다',()=>{
  const conditions = {...settings,stockCode:'A',stockMetric:'revenue' as const,
    companies:{A:{company:'기업A',quarter:'2026Q3',revenueChange:7,filings:{main:0}}}};
  const data = {conditions,metrics:[]};
  expect(topicReport('stocks',plan,edition,data).value).toBe('7%');
  const filing = {...conditions,stockMetric:'disclosure' as const};
  expect(topicReport('stocks',plan,edition,{...data,conditions:filing}).value).toBe('자료 확인 전');
  expect(topicReport('stocks',plan,edition,{...data,conditions:{...filing,coverage:{days:30,to:'2027-01-01'}}}).value).toBe('0건');
});

it('품목과 수량을 유지하고 집계 대상에서 빠진 품목은 다른 값으로 대체하지 않는다',()=>{
  const conditions = {...settings,basket:{cabbage:2},groceries:[
    {id:'cabbage',name:'배추',unit:'1포기',price:3369,regday:'2026-12-31'}]};
  expect(topicReport('wallet',plan,edition,{metrics:[],conditions}).value).toBe('6,738원');
  expect(topicReport('wallet',plan,edition,{metrics:[],conditions:{...conditions,groceries:[]}}).value).toBe('자료 확인 전');
});

it('달러 수수료를 총액에 한 번만 더하고 마지막에 반올림한다',()=>{
  const conditions={...settings,dollars:500,exchangeFeeRate:1,fx:{fx:1334.8,fxDate:'2026-12-31'}};
  expect(topicReport('exchange',plan,edition,{metrics:[],conditions}).value).toBe('674,074원');
  expect(topicReport('exchange',plan,edition,{metrics:[],conditions:{...conditions,exchangeFeeRate:0}}).value).toBe('667,400원');
});

it('장바구니에서 품목별 수량을 곱한 금액을 더하고 가격 누락 시 합계를 보류한다',()=>{
  const conditions={...settings,basket:{cabbage:2,onion:1},groceries:[
    {id:'cabbage',name:'배추',unit:'1포기',price:3369,regday:'2026-12-31'},
    {id:'onion',name:'양파',unit:'1kg',price:2669,regday:'2026-12-31'}]};
  const result=topicReport('wallet',plan,edition,{metrics:[],conditions});
  expect(result.value).toBe('9,407원');
  expect(result.rows).toEqual([['배추 1포기 × 2','6,738원'],['양파 1kg × 1','2,669원']]);
  expect(topicReport('wallet',plan,edition,{metrics:[],conditions:{...conditions,groceries:conditions.groceries.slice(1)}}).value).toBe('자료 확인 전');
});

const groceries=[
  {id:'a',name:'배추',unit:'1포기',regday:'2026-12-31',price:3369,prevRegday:'2026-12-30',prevPrice:3189,yearAgoPrice:4780},
  {id:'b',name:'양파',unit:'1kg',regday:'2026-12-31',price:2669,prevRegday:'2026-12-30',prevPrice:2425,yearAgoPrice:2141}
];
const cartReport=(items:typeof groceries)=>topicReport('wallet',plan,edition,
  {metrics:[],conditions:{...settings,basket:{a:2,b:1},groceries:items}});

it('같은 수량으로 이전 조사일과 1년 전 장보기 비용을 비교한다',()=>{
  const result=cartReport(groceries);
  expect(result.change).toEqual({delta:604,label:'+604원',basis:'2026-12-30 대비'});
  expect(result.note).toContain('2026-12-30 8,803원 대비 +604원 (6.9% 상승)');
  expect(result.note).toContain('1년 전 11,701원 대비 −2,294원 (19.6% 하락)');
  expect(result.rows[0][1]).toBe('6,738원 (+360원)');
});

it('일부 품목의 비교가격이 없거나 날짜가 다르면 해당 기간만 보류한다',()=>{
  const result=cartReport([groceries[0],{...groceries[1],prevRegday:'2026-12-29'}]);
  expect(result.change).toBeUndefined();
  expect(result.note).toContain('이전 조사일 비교 불가');
  expect(result.note).toContain('11,701원');
  expect(result.rows[0][1]).toBe('6,738원');
  expect(cartReport([groceries[0],{...groceries[1],yearAgoPrice:0}]).note).toContain('1년 전 비교 불가');
});

it('달러 환전은 양쪽에 같은 금액과 수수료를 적용한다',()=>{
  const conditions={...settings,dollars:500,exchangeFeeRate:1,fx:{fx:1334.8,fxPrev:1332.8,fxDate:'2026-12-31',fxPrevDate:'2026-12-30'}};
  expect(topicReport('exchange',plan,edition,{metrics:[],conditions}).change).toEqual({delta:1010,label:'+1,010원',basis:'2026-12-30 대비'});
  expect(topicReport('exchange',plan,edition,{metrics:[],conditions}).note).toContain('2026-12-30 대비 +1,010원');
});

it('매매와 전세의 기준월과 중위금액을 구분한다',()=>{
  const housing={saleMedian:2010000000,saleMonth:'2026-10',salePrevMedian:1890000000,salePrevMonth:'2026-09',
    deposit:780000000,depositMonth:'2026-10',previousDeposit:800000000,previousMonth:'2026-09'};
  const conditions={...settings,housing};
  expect(topicReport('house',plan,edition,{metrics:[],conditions}).note).toContain('1억 2,000만원 (6.3%) 올랐어요');
  const rent={...conditions,mode:'rent' as const};
  expect(topicReport('house',plan,edition,{metrics:[],conditions:rent}).change).toEqual({delta:-20000000,label:'−2,000만원',basis:'2026-09 대비'});
  expect(topicReport('house',plan,edition,{metrics:[],conditions:rent}).note).toContain('2,000만원 (2.5%) 내렸어요');
  expect(topicReport('house',plan,edition,{metrics:[],conditions:{...rent,housing:{...housing,previousMonth:'2026-10'}}}).note).toContain('자료가 부족');
});

it('시장 평균의 월 이자 변화를 별도로 보여주고 설정 금리를 유지한다',()=>{
  const conditions={...settings,mode:'loan' as const,mortgage:{ecosPrevMonth:'2026-10',ecosMonth:'2026-11',ecosPrev:4.98,ecosLatest:4.96}};
  const report=topicReport('house',plan,edition,{metrics:[],conditions});
  expect(report.value).toBe('1,000,000원');
  expect(report.note).toContain('5,000원 감소');
});

it('엔화는 100엔 기준으로 계산하고 엔화 자료가 없으면 달러로 대체하지 않는다',()=>{
  const conditions={...settings,currency:'JPY' as const,yenAmount:100000,exchangeFeeRate:1,dollars:500,fx:{fx:1334.8,fxDate:'2026-12-31'}};
  const yen={now:821.87,date:'2026-12-31',previous:{date:'2026-12-30',value:819.08}};
  const data={metrics:[],conditions};
  const report=topicReport('exchange',plan,{...edition,yen},data);
  expect(report.value).toBe('830,089원');
  expect(report.note).toContain('+2,818원');
  expect(report.query).toBe('원·엔 환율');
  expect(topicReport('exchange',plan,{...edition,yen:null},data).value).toBe('자료 확인 전');
});

it('같이 담은 환전 조건에는 가격을 저장하지 않고 새 기준율로 다시 계산한다',()=>{
  const item=extraFor('exchange',{currency:'JPY',yenAmount:10000,exchangeFeeRate:0.5,fx:{fx:1200,fxDate:'2026-11-30'}});
  if(!item) throw new Error('저장 조건 누락');
  expect(item.choice).not.toHaveProperty('fx');
  const conditions=withChoice({...settings,dollars:500,currency:'USD'},item);
  expect(topicReport('exchange',plan,{...edition,yen:{date:'2026-12-31',now:821.87}},{metrics:[],conditions}).value).toBe('82,598원');
  expect(topicReport('exchange',plan,{...edition,yen:{date:'2027-01-01',now:830}},{metrics:[],conditions}).value).toBe('83,415원');
});

it('다른 구의 리포트를 열 때 대표 지역의 가격을 가져오지 않는다',()=>{
  const item=extraFor('house',{mode:'sale',housingDistrict:'송파구'});
  if(!item) throw new Error('저장 조건 누락');
  const current={...settings,housing:{saleMedian:500000000},areas:{송파구:{saleMedian:2010000000}}};
  expect(withChoice(current,item).housing?.saleMedian).toBe(2010000000);
  expect(withChoice({...current,areas:{}},item).housing).toBeUndefined();
});

it('장바구니 비교는 같은 조사일의 전체 품목을 수량과 단위까지 구분한다',()=>{
  const first=cartReport(groceries).snapshot;
  expect(first?.amount).toBe(9407);
  expect(cartReport([...groceries].reverse()).snapshot?.key).toBe(first?.key);
  expect(cartReport(groceries.slice(1)).snapshot).toBeUndefined();
  expect(cartReport([{...groceries[0],regday:'2026-12-30'},groceries[1]]).snapshot).toBeUndefined();
  expect(cartReport([{...groceries[0],unit:'1kg'},groceries[1]]).snapshot?.key).not.toBe(first?.key);
  expect(topicReport('wallet',plan,edition,{metrics:[],conditions:{...settings,basket:{a:1,b:1},groceries}}).snapshot?.key).not.toBe(first?.key);
});

it('환전 비교는 환율 변화를 반영하고 금액이나 수수료 변경은 구분한다',()=>{
  const quote=(dollars=500,exchangeFeeRate=1,fx=1300)=>topicReport('exchange',plan,edition,
    {metrics:[],conditions:{...settings,dollars,exchangeFeeRate,fx:{fx,fxDate:'2026-12-31'}}}).snapshot;
  expect(quote()?.amount).toBe(656500);
  expect(quote(500,1,1320)?.key).toBe(quote()?.key);
  expect(quote(100)?.key).not.toBe(quote()?.key);
  expect(quote(500,0)?.key).not.toBe(quote()?.key);
});
