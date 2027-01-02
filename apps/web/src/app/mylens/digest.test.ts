import { expect,it } from 'vitest';
import { digestLead, relatedNews } from './digest';
import { topicReport, type Edition } from './reports';
import { emptyPlan } from './travel/trip';

const edition:Edition={points:{},yen:{now:821.87,date:'2026-12-31',previous:{date:'2026-12-30',value:819.08}}};
const conditions={district:'노원구',places:{노원구:''},townMetric:'commute' as const,housingDistrict:'송파구',districts:[],housingDistricts:[],mode:'sale' as const,principal:0,currentRate:null,loanType:'none' as const,currency:'JPY' as const,yenAmount:10000,exchangeFeeRate:0.5};
const yen={topic:'exchange' as const,report:topicReport('exchange',emptyPlan,edition,{metrics:[],conditions})};

it('환전 비용 변화에 해당 금액과 직전 관측일을 명시한다',()=>{
  expect(digestLead([yen])).toBe('10,000엔 환전 비용은 2026-12-30보다 280원 늘었습니다.');
  expect(digestLead([{report:{...yen.report,highlight:undefined}}])).toBe('');
});
it('관측 지점이 없으면 다른 구의 값이 있어도 혼잡도를 표시하지 않는다',()=>{
  const result=topicReport('town',emptyPlan,edition,{metrics:[],conditions});
  expect(result.unsupported).toBe(true);
  expect(result.value).toBe('관측 지점 없음');
});
it('주제와 일치하는 서울경제 기사만 중복 없이 연결한다',()=>{
  const article={fact:'엔화 환율',link:'https://www.sedaily.com/article/123',eventAt:'2026-12-31',basis:'12/31'};
  const matched=relatedNews([yen,yen],[article,{...article,link:'https://example.org/'},{...article,link:'https://www.sedaily.com/article/124',fact:'달러 환율'}]);
  expect(matched.map(m=>m.article)).toEqual([article]);
});
it('원화 결제나 달러 투자액만으로 환전 기사에 연결하지 않는다',()=>{
  const usd={...yen,report:{...yen.report,currency:'USD' as const}};
  const match=(fact:string)=>relatedNews([usd,yen],[{fact,link:'https://www.sedaily.com/article/123',eventAt:'2027-01-01',basis:'1/1'}]);
  for(const title of ['법원엔 강경 대응','두나무 원화 거래액 증가','두나무 1억 달러 투자','달러 결제 전환율 개선','원화 스테이블코인']) expect(match(title)).toHaveLength(0);
  for(const title of ['원·엔 환율 상승','원/달러 급등','엔화 강세','달러 환전']) expect(match(title)).toHaveLength(1);
});
