import { noReading } from './digest';
import { growth } from './earnings';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { GroceryPicker } from './GroceryPicker';
import { measures } from './choiceReports';
import type { Conditions, StockMetric, HomeMetric, HousingMode, TownMetric } from '@/widgets/LivingDashboard/TopicContext';
import { housingMoney, topicReport, type Edition } from './reports';
import { emptyPlan } from './travel/trip';

const housing = {sale:'매매',rent:'전세',loan:'대출 이자'};
const town = {fuel:'휘발유',commute:'혼잡도',parking:'주차'};
type Props = {
  topic:'house'|'town'|'wallet'|'exchange'|'stocks';
  conditions:Conditions;
  slot:HTMLElement;
  edition:Edition;
  onDone:()=>void;
  onSave?:(change:Partial<Conditions>)=>boolean|string;
  onCancel?:()=>void;
  editing?:boolean;
};
type Option = [string,string,string];

export function TopicConditions(props:Props) {
  function save(change:Partial<Conditions>){
    if(props.onSave) return props.onSave(change);
    const detail={...change,saved:false};
    props.slot.dispatchEvent(new window.CustomEvent('select-condition',{detail}));
    if(detail.saved) props.onDone();
    return detail.saved;
  }
  if(props.topic==='wallet') return <GroceryPicker items={props.conditions.groceries}
    initial={props.editing?props.conditions.basket:undefined} onCancel={props.onCancel} save={basket=>save({basket})===true}/>;
  return <Steps {...props} save={save}/>;
}

function Steps({topic,conditions:c,edition,onCancel,editing,save}:Props & {save:(change:Partial<Conditions>)=>boolean|string}) {
  const [path,setPath] = useState<string[]>(()=>{
    if (!editing) return [];
    if (topic==='stocks') return c.stockCode && c.stockMetric?[c.stockCode,c.stockMetric]:[];
    if (topic==='exchange') {
      const amount=c.currency==='JPY'?c.yenAmount:c.dollars;
      return amount && c.exchangeFeeRate!=null?[c.currency??'USD',String(amount),String(c.exchangeFeeRate)]:[];
    }
    if (topic==='town') return c.townMetric==='commute' && !c.places?.[c.district]?[c.district]:[c.district,c.townMetric ?? 'fuel'];
    if (c.mode==='loan') return c.currentRate==null?['loan']:['loan',String(c.principal/10000),String(c.currentRate)];
    return [c.mode,c.housingDistrict];
  });
  const [rateType,setRateType]=useState(c.loanType==='fixed'?'fixed':'variable');
  const [error,setError] = useState('');
  const [metrics,setMetrics] = useState<HomeMetric[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const [first,second,third] = path;
  const area = topic==='town' ? first : undefined;
  const previewTown=c.previewTown;
  useEffect(()=>{
    if (area) return previewTown?.(area,setMetrics);
  },[area,previewTown]);
  useEffect(()=>{
    if (moved.current && heading.current) {
      heading.current.focus({preventScroll:true});
      if(heading.current.getBoundingClientRect().top < 140) heading.current.scrollIntoView({block:'center'});
    }
  },[path]);
  const move = (next:string[])=>{
    if (next[0]!==first) setMetrics([]);
    moved.current=true;
    setError('');
    setPath(next);
  };
  const mode = first as HousingMode;
  const loan = topic==='house' && mode==='loan';
  const step = path.length;
  let title = '';
  let hint = '';
  let options:Option[] = [];
  let change:Partial<Conditions>|undefined;
  let number: {label:string;min:number;max:number;step:number}|undefined;
  const district = (list:string[],info:(name:string)=>string)=>{
    title = topic==='town'?'어느 동네가 궁금하세요?':'어디에 집을 알아보세요?';
    hint = '서울 · '+list.length+'개 자치구';
    options = list.map(name=>[name,name,info(name)]);
  };
  let labels:string[]=[];
  if(topic==='stocks'){
    const stock=c.companies?.[first];
    const company=stock?.company;
    labels=[company||first,measures[second as StockMetric]];
    if(!first){
      title='어떤 기업을 볼까요?';
      hint='분기 실적과 공시를 제공하는 기업입니다.';
      options=Object.entries(c.companies??{}).map(([code,item])=>[code,item.company,code+' · '+item.quarter]);
    } else if(!second){
      title=company+'의 무엇이 궁금하세요?';
      hint='기업 실적은 전년 같은 분기와 비교합니다.';
      options=[['profit',measures.profit,growth(stock?.operatingProfitChange)],['revenue',measures.revenue,growth(stock?.revenueChange)],['disclosure',measures.disclosure,c.coverage?.days && stock?.filings?.main!=null?c.coverage.days+'일간 '+stock.filings.main+'건':'집계 확인 전']];
    } else change={stockCode:first,stockMetric:second as StockMetric};
  } else if(topic==='exchange'){
    const japan=first==='JPY';
    const unit=japan?'엔':'달러';
    labels=[japan?'일본 엔화':'미국 달러',Number(second).toLocaleString('ko-KR')+unit,third+'%'];
    if(!first){
      title='어떤 통화로 환전할까요?';
      hint='원화로 살 외화를 골라주세요.';
      options=[
        ['USD','미국 달러',c.fx?.fx?'1달러 · '+c.fx.fx.toLocaleString('ko-KR')+'원 · '+c.fx.fxDate:'USD · 환율 확인 전'],
        ['JPY','일본 엔화',edition.yen?'100엔 · '+edition.yen.now.toLocaleString('ko-KR')+'원 · '+edition.yen.date:'JPY · 환율 확인 전']
      ];
    } else if(!second){
      title=japan?'엔화를 얼마나 살까요?':'달러를 얼마나 살까요?';
      hint='금액을 고르거나 직접 입력하세요.';
      options=(japan?[10000,50000,100000]:[100,500,1000]).map(n=>[String(n),n.toLocaleString('ko-KR')+unit,'매수 금액']);
      number=japan?{label:'금액 (JPY)',min:1,max:1000000000,step:1}:{label:'금액 (USD)',min:0.01,max:10000000,step:0.01};
    } else if(!third){
      title='추가 수수료를 포함할까요?';
      hint='은행별 실제 수수료율을 모르면 제외하고 기준율로 계산해 보세요.';
      options=[['0','제외','매매기준율만 적용'],['0.5','0.5%','수수료 예시'],['1','1%','수수료 예시']];
      number={label:'추가 수수료 (%)',min:0,max:20,step:0.01};
    } else change=japan?{currency:'JPY',yenAmount:Number(second),exchangeFeeRate:Number(third)}
      :{currency:'USD',dollars:Number(second),exchangeFeeRate:Number(third)};
  } else if (topic==='town') {
    if (!area) district(c.districts,n=>c.places?.[n] || '');
    else if (!second) {
      title=area+'에서 무엇을 먼저 볼까요?';
      hint=c.places?.[area]?'먼저 볼 지표를 선택하세요.':'이 구에는 혼잡도 관측 지점이 없어요. 다른 지표를 골라주세요.';
      options=(Object.keys(town) as TownMetric[]).map(id=>{
        if(id==='commute' && !c.places?.[area]) return [id,town[id],'관측 지점 없음'];
        const metric=metrics.find(m=>m.id===id);
        return [id,town[id],metric ? metric.label+' · '+metric.value : '조회 중'];
      });
    } else change={district:area,townMetric:second as TownMetric};
  } else if (!first) {
    title='집에 대해 뭐가 궁금하세요?';
    hint='하나를 고르면 필요한 조건만 물어봐요.';
    options=[['sale','매매','아파트가 얼마에 팔렸을까?'],['rent','전세','새로 계약한 보증금은 얼마일까?'],['loan','대출 이자','한 달 이자는 얼마나 될까?']];
  } else if (!loan && !second) {
    district(c.housingDistricts,name=>{
      const h=c.areas?.[name];
      const price=mode==='sale'?h?.saleMedian:h?.deposit;
      const month=mode==='sale'?h?.saleMonth:h?.depositMonth;
      return price==null?'자료 확인 전':housingMoney(price)+' · '+month;
    });
    hint+=' · 아파트 '+(mode==='sale'?'매매 중위가격':'신규 전세 중위 보증금')+' · 국토교통부 실거래가';
  } else if (!loan) change={mode,housingDistrict:second,housing:c.areas?.[second]};
  else if (!second) {
    title='대출 원금은 얼마인가요?';
    hint='예시 금액을 고르거나 직접 입력하세요.';
    options=['10000','20000','30000'].map(n=>[n,housingMoney(Number(n)*10000),'원금 예시']);
    number={label:'원금 (만원)',min:100,max:1000000,step:1};
  } else if (!third) {
    title='연 금리는 얼마인가요?';
    hint='시중 금리와 무관한 계산 예시입니다. 실제 적용 금리를 입력할 수 있어요.';
    options=['3.5','4','4.5'].map(n=>[n,n+'%','연 금리 예시']);
    number={label:'연 금리 (%)',min:0,max:30,step:0.01};
  } else change={mode,principal:Number(second)*10000,currentRate:Number(third),loanType:rateType==='fixed'?'fixed':'variable'};



  const report=change && topicReport(topic,emptyPlan,edition,{metrics,conditions:{...c,...change}});
  const canSave=report && !report.unsupported && !noReading(report.value);
  if(!labels.length) labels=topic==='town'?[first,town[second as TownMetric]]:[housing[mode],loan?housingMoney(Number(second)*10000):second,third+'%'];
  return <section className="ml-steps" aria-label="내 조건 찾기">
    <div className="ml-trail">
      {path.map((_,i)=><button key={i} onClick={()=>move(path.slice(0,i))} aria-label={labels[i]+' 변경'}>
        <Check size={15}/>{labels[i]}<ChevronDown size={14}/>
      </button>)}
      {step>0 && <button onClick={()=>move(path.slice(0,-1))}>← 이전</button>}
      {onCancel && <button onClick={onCancel}>취소</button>}
    </div>
    <div key={path.join('/')} className="ml-stage">
      <h2 tabIndex={-1} ref={heading}>{report?.label ?? title}</h2>
      {report ? <>
        <div className="ml-answer" aria-live="polite">
          <strong>{report.value}</strong><p>{report.note}</p><small>{report.source}</small>
        </div>
        {loan && <label>금리 유형 <select value={rateType} onChange={e=>setRateType(e.target.value)}>
          <option value="variable">변동금리</option><option value="fixed">고정금리</option>
        </select></label>}
        {canSave && <p>이 브라우저에 선택한 조건을 저장합니다.</p>}
        {!canSave && topic==='town' && <button onClick={()=>move([first])}>다른 지표 선택 →</button>}
        <div className="ml-actions">
          {canSave && <button className="ml-primary" onClick={()=>{if(!change) return;
            const result=save(change);
            if(result!==true) setError(result||'브라우저 저장소를 확인해 주세요.');}}>{editing?'변경 저장':'이 조건으로 담기'} <ArrowRight size={16}/></button>}
          <button onClick={()=>move(path.slice(0,topic==='house'||topic==='exchange'?1:0))}>{loan?'원금 변경':topic==='stocks'?'다른 기업 보기':topic==='exchange'?'환전 금액 변경':'다른 구 보기'}</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </> : <>
        <p>{options.length?hint:'지금은 자료를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.'}</p>
        <div className={'ml-step-options'+(options.length>4?' ml-areas':'')}>
          {options.map(([id,label,caption])=><button key={id} disabled={topic==='town' && id==='commute' && !c.places?.[first]} onClick={()=>move([...path,id])}>
            <span>{label}</span><small>{caption}</small>
          </button>)}
        </div>
        {number && <form onSubmit={e=>{
          e.preventDefault();
          move([...path,String(Number(new FormData(e.currentTarget).get('amount')))]);
        }}>
          <label>{number.label} <input type="number" name="amount" min={number.min} max={number.max} step={number.step} inputMode="decimal" required placeholder="직접 입력"/></label>
          <button type="submit">적용 →</button>
        </form>}
      </>}
    </div>
  </section>;
}
