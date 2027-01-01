import type { ExchangeHistory, ExchangeInput } from './exchangeHistory';
import type { Earnings } from './earnings';
import { choiceReport } from './choiceReports';
import type { Conditions, DashboardData } from '@/widgets/LivingDashboard/TopicContext';
import type { Observation } from '@/features/living-economy/server/observations';
import { companions, day, places, type Plan, type TravelField } from './travel/trip';
import type snapshot from './travel/tokyo.json';

export const catalog = {
  travel: ['여행 준비','여행 예산·날씨','travel'],
  house: ['내 집 마련','매매·전세·대출 이자','mortgage'],
  stocks: ['주식 투자','기업 실적·공시','earnings'],
  wallet: ['생활비 관리','장보기·품목별 가격','base-rate'],
  town: ['우리 동네','기름값·혼잡도','fuel'],
  exchange: ['환전','미국 달러 · 일본 엔화','usd-krw'],
} as const;
export type Topic = keyof typeof catalog;
export const topicOrder:Topic[]=['house','wallet','travel','stocks','town','exchange'];
export type Edition = {
  points: Record<string, Observation[]>;
  letter?: { title:string; path:string; date:string };
  tokyo?: typeof snapshot;
  yen: ExchangeHistory | null;
};
export type Summary = {
  snapshot?:import('./visit').Snapshot;
  trend?:ExchangeInput;
  change?:{delta:number;label:string;basis:string};
  earnings?:Earnings; highlight?:string; unsupported?:boolean;
  currency?:Conditions['currency']; title:string; label:string; value:string; note:string; source:string; rows:string[][]; query:string;
};
export const topicMetrics: Record<Topic,string[]> = {
  house:['interest','housing'],
  wallet:['basket','benefits','weekly'],
  stocks:['stock','profitability','disclosure'],
  town:['fuel','commute','parking'],
  exchange:['market'],
  travel:[],
};

export const topicIds = Object.keys(catalog) as Topic[];
const fmt = (n:number) => Math.round(n).toLocaleString('ko-KR');

export function summarize(id: Topic, plan: Plan, edition: Edition): Summary {
  const [title, , slug] = catalog[id];
  if (id !== 'travel') {
    const [point, ...others] = edition.points[slug] ?? [];
    const source = { house:'한국은행 ECOS', stocks:'금융감독원 DART', wallet:'한국은행 ECOS', town:'오피넷', exchange:'한국은행 ECOS' }[id];
    const label = { house:'주담대 신규 대출 평균', stocks:'분기 영업이익', wallet:'한국은행 기준금리', town:'지역별 유가', exchange:'달러 매매기준율' }[id];
    const note = {
      house:'신규 대출의 시장 평균으로, 개인 약정 금리와 차이가 있어요.',
      stocks:'수록 기업의 영업이익입니다. 결산 시점과 공시일을 확인하세요.',
      wallet:'예금·대출 금리에 영향을 주는 한국은행의 정책 금리입니다.',
      town:'서울 자치구의 보통휘발유 가격입니다. 내 동네는 주제 브리핑에서 설정하세요.',
      exchange:'은행별 환전 수수료와 우대 조건은 포함하지 않았어요.',
    }[id];
    return { title, label: id === 'stocks' && point ? point.label+' 영업이익' : point?.label && id === 'town' ? point.label : label,
      value: point?.value ?? '조회 자료 없음', note,
      source:[source,point?.basis].filter(Boolean).join(' · '), query:label,
      rows:others.slice(0,2).map(row => [row.label+' · '+row.basis, row.value]) };
  }
  if (plan.fields?.length) {
    const facts = selectedFacts(plan,edition);
    if (facts.length) {
      const [lead,...more] = facts;
      return {title:places[plan.city][0]+' 여행', label:lead.label, value:lead.value, source:lead.source,
        note:lead.note, query:places[plan.city][0]+' '+(plan.likes?.[0] || '여행'),
        rows:more.map(f=>[f.label,f.value])};
    }
  }
  return tripSummary(plan,edition);
}

function tripSummary(plan:Plan,edition:Edition):Summary {
  const city = places[plan.city][0];
  const trip = city+' 여행';
  const { tokyo, yen } = edition;
  const query = plan.likes?.[0] === '후지산' ? '후지산' : city+' '+(plan.likes?.[0] || '여행');
  if (plan.city === 'tokyo' && tokyo) {
    const companion = plan.companion ?? 'all';
    const group = tokyo.survey[companion];
    if (day(plan.end) - day(plan.start) === 3) {
      const { items } = group;
      return { title:trip, label:'도쿄 3박 · 1인 총지출 중앙값', value:fmt(items.支出総額.median)+'엔',
        note:'한국인 개별 관광객 '+group.valid+'명 · 동행자 '+companions[companion][0]+' · 항공료 별도',
        source:'2025년 도쿄도 조사 · 서울경제 집계', query,
        rows:[['숙박',fmt(items.宿泊費.median)+'엔'],['식음료',fmt(items.飲食費.median)+'엔'],['쇼핑',fmt(items.買物費.median)+'엔']] };
    }
    const prices = [tokyo.prices[2102],tokyo.prices[2142],tokyo.prices[2162]];
    const sum = (i:number) => prices.reduce((total,list) => total+list[i],0);
    return { title:trip, label:'라멘·돈카츠 정식·커피 각 하나', value:fmt(sum(12))+'엔',
      note:'도쿄 23구에서 1년 전보다 '+fmt(sum(12)-sum(0))+'엔 더 들어요.',
      source:'2026년 12월 · 일본 총무성 조사 재계산', query,
      rows:['라멘','돈카츠 정식','다방 커피'].map((name,i) => [name,fmt(prices[i][12])+'엔']) };
  }
  const needed = Math.max(0, Number(plan.budget)-Number(plan.exchanged));
  const kr = plan.city === 'seoul';
  return { title:trip, label:'100엔 매매기준율', value:yen ? yen.now.toLocaleString('ko-KR')+'원' : '환율 확인 중',
    note:'여행 예산과 환전한 금액으로 남은 비용을 계산해 보세요.', query,
    source:yen ? yen.date+' · 한국은행 ECOS · 수수료 제외' : '최근 7일 이내 환율 자료가 없어요.',
    rows:yen && needed ? [['남은 환전 비용',fmt(kr ? needed*100/yen.now : needed*yen.now/100)+(kr?'엔':'원')]] : [] };
}

export type TravelFact = Pick<Summary,'label'|'value'|'source'|'note'> & {id:TravelField};

export function travelFacts(plan:Plan, edition:Edition) {
  const kr = plan.city==='seoul';
  const rate = edition.yen;
  const source = rate ? rate.date+' · 한국은행 ECOS' : '한국은행 ECOS · 최근 환율 확인 전';
  const facts:TravelFact[] = [
    {id:'yen',label:'100엔 매매기준율',value:rate ? rate.now.toLocaleString('ko-KR')+'원' : '확인 전',source,note:'은행 수수료와 환율 우대는 제외했어요.'},
    {id:'cost',label:kr?'10만원 환전 예시':'10만 엔 환전 예시',value:rate ? (kr?fmt(100000*100/rate.now)+'엔':fmt(1000*rate.now)+'원'):'확인 전',source,note:'매매기준율로 환산한 수수료 제외 금액입니다.'},
  ];
  if(!kr) {
    const weather = (id:'rain'|'fuji',name:string):TravelFact=>({id,label:name+' 강수확률',value:'단기 예보',source:'일본 기상청 · 6시간 단위',note:'현재 또는 다음 6시간 구간의 단기 예보입니다.'});
    facts.push(weather('rain',places[plan.city][0]));
    if(plan.city==='tokyo') facts.push(weather('fuji','후지 5호'));
  }
  if(plan.city==='tokyo' && edition.tokyo) {
    const food = tripSummary({...plan,start:'',end:''},edition);
    const group = edition.tokyo.survey[plan.companion ?? 'all'];
    facts.push({...food,id:'food',label:'도쿄 외식 물가',note:food.label+' · '+food.note},
      {id:'spend',label:'도쿄 3박 1인 지출 중앙값',value:fmt(group.items.支出総額.median)+'엔',
        source:'2025년 도쿄도 조사 · 서울경제 집계',note:companions[plan.companion ?? 'all'][0]+' · 한국인 개별 관광객 '+group.valid+'명 · 항공료 제외'});
  }
  return facts;
}

export function selectedFacts(plan:Plan,edition:Edition) {
  const facts = travelFacts(plan,edition);
  return (plan.fields ?? []).flatMap(id=>facts.filter(f=>f.id===id));
}

export function housingMoney(won:number) {
  if (won===0 || won%10000) return fmt(won)+'원';
  const eok = Math.floor(won/100000000);
  const man = Math.round(won%100000000/10000);
  return [eok && eok+'억',man && fmt(man)+'만'].filter(Boolean).join(' ')+'원';
}

function medianChange(now:number,month?:string,prior?:number,priorMonth?:string) {
  if (!prior || prior<=0 || !month || !priorMonth || priorMonth>=month) return '비교할 이전 거래 자료가 부족해요.';
  const delta=now-prior;
  const base=priorMonth+' '+housingMoney(prior)+' 대비 ';
  if (!delta) return base+'변동이 없어요.';
  const pct=Math.abs(delta/prior*100);
  return base+housingMoney(Math.abs(delta))+' ('+(pct<0.05?'0.1% 미만':pct.toFixed(1)+'%')+') '+(delta>0?'올랐어요.':'내렸어요.');
}

function mortgageChange({mortgage:m,principal}:Conditions) {
  if (!m || !m.ecosPrevMonth || !m.ecosMonth || m.ecosPrevMonth>=m.ecosMonth ||
    !Number.isFinite(m.ecosPrev) || !Number.isFinite(m.ecosLatest)) return '';
  const diff=Math.round(principal*m.ecosLatest/1200)-Math.round(principal*m.ecosPrev/1200);
  const change=diff ? fmt(Math.abs(diff))+'원 '+(diff>0?'증가':'감소') : '변동 없음';
  return ' 신규 주담대 평균 금리('+m.ecosPrevMonth+' '+m.ecosPrev+'% → '+m.ecosMonth+' '+m.ecosLatest+'%)를 같은 원금에 적용한 예시는 월 이자 '+change+'입니다.';
}

export function topicReport(id:Topic,plan:Plan,edition:Edition,data:DashboardData|null):Summary {
  const c = data?.conditions;
  if (!data || !c) return summarize(id,plan,edition);
  if (id!=='town' && id!=='house') return choiceReport(id,c,edition.yen) ?? summarize(id,plan,edition);
  if (id==='town') {
    const items = topicMetrics.town.flatMap(key=>data.metrics.filter(m=>m.id===key));
    const main = items.find(m=>m.id===(c.townMetric ?? 'fuel'));
    if (c.townMetric==='parking' || c.townMetric==='commute') {
      const park = c.townMetric==='parking';
      if(!park && c.places && !c.places[c.district]) return {
        title:c.district+' 생활 정보',label:c.district+' 혼잡도',unsupported:true,
        value:'관측 지점 없음',note:'이 지역은 실시간 혼잡도를 제공하지 않아요. 휘발유 가격이나 주차 정보를 선택해 보세요.',
        source:'서울시 실시간 도시데이터',query:c.district+' 교통',rows:[]};
      const label = park ? c.district+' 공영주차 최다 빈자리' : (c.places?.[c.district]||c.district)+' 혼잡도';
      return {title:c.district+' 생활 정보',label,value:main?.value ?? '조회 중',
        note:park?'집계된 공영주차장 중 빈자리가 가장 많은 한 곳의 수치입니다.':'대표 지점 한 곳의 혼잡도입니다.',
        source:main?.basis || '서울시 공개 자료',query:label,rows:items.filter(m=>m!==main).map(m=>[m.label,m.value])};
    }
    const fuel = items.find(m=>m.id==='fuel');
    const reading = fuel?.reading;
    return {title:c.district+' 생활 정보',label:reading?.label ?? c.district+' 휘발유',value:reading ? reading.amount.toLocaleString('ko-KR')+reading.unit : fuel?.value ?? '확인 전',
      source:reading ? reading.date.replace('T',' ')+' · '+reading.source : fuel?.basis ?? '오피넷',note:'혼잡도는 구 안의 대표 지점 기준입니다.',query:c.district+' 교통',
      rows:items.filter(m=>m!==fuel).map(m=>[m.label,m.value])};
  }
  if (c.mode==='loan') {
    if (c.currentRate==null || c.loanType==='none') return summarize(id,plan,edition);
    const market=mortgageChange(c);
    const annual = c.principal*c.currentRate/100;
    return {title:'내 집 마련',label:'월 이자 예상액',value:fmt(annual/12)+'원',
      note:'원금 '+housingMoney(c.principal)+' · 연 '+c.currentRate+'% · 원금을 유지하면 연 이자는 '+fmt(annual)+'원입니다.'+market,
      source:'설정 금리 기준 단순 계산 · 원금 상환액 제외'+(market?' · 시장 평균은 한국은행 ECOS':''),query:'주택담보대출 금리',rows:[]};
  }
  const h = c.housing;
  const sale = c.mode==='sale';
  const amount = sale?h?.saleMedian:h?.deposit;
  const count = sale?h?.saleCount:h?.depositCount;
  const month = sale?h?.saleMonth:h?.depositMonth;
  const prior = sale?h?.salePrevMedian:h?.previousDeposit;
  const priorMonth = sale?h?.salePrevMonth:h?.previousMonth;
  const query = c.housingDistrict+' 아파트 '+(sale?'매매':'전세');
  const delta=amount && prior && month && priorMonth && priorMonth<month ? amount-prior : null;
  return {snapshot:amount && month ? {key:query,date:month,amount,unit:'원'} : undefined,
    change:delta===null?undefined:{delta,label:delta?(delta>0?'+':'−')+housingMoney(Math.abs(delta)):'변동 없음',basis:priorMonth+' 대비'},
    title:'내 집 마련',label:query+(sale?' 중위가격':' 신규 계약 중위 보증금'),
    highlight:amount && prior && delta
      ? month+' '+query+' 중간값은 '+priorMonth+'보다 '+housingMoney(Math.abs(amount-prior))+(amount>prior?' 올랐습니다.':' 내렸습니다.') : undefined,
    value:amount==null?'자료 확인 전':housingMoney(amount),
    note:amount==null?'해당 지역의 거래 자료가 부족합니다.':medianChange(amount,month,prior,priorMonth)+' '+(count?fmt(count)+'건의 ':'')+'거래 중간값으로, 거래된 단지와 면적에 따라 달라져요.',
    source:[month,'국토교통부 실거래가'].filter(Boolean).join(' · '),query,rows:[]};
}
