import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, Plus } from 'lucide-react';
import { travelFacts, type Edition } from '../reports';
import { canSave, companions, emptyPlan, interests, places, type City, type Plan } from './trip';
import { FactValue } from './FactValue';

type Props = {
  edition:Edition;
  saved?:Plan;
  onSave:(plan:Plan)=>void;
  onBack:()=>void;
  error:string;
};

export function TravelPicker({edition,saved,onSave,onBack,error}:Props) {
  const [plan,setPlan] = useState<Plan|null>(null);
  const drafts = useRef<Partial<Record<City,Plan>>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    heading.current?.scrollIntoView({block:'nearest'});
  },[plan?.city]);
  function select(city:City) {
    const current = drafts.current[city] ?? (saved?.city===city ? saved : {...emptyPlan,city});
    const ids = travelFacts(current,edition).map(f=>f.id);
    setPlan({...current,fields:current.fields?.filter(id=>ids.includes(id)) ?? []});
  }
  const facts = plan ? travelFacts(plan,edition) : [];
  const fields = plan?.fields ?? [];
  const replacing = saved && plan && saved.city!==plan.city;
  return <section className="ml-personal ml-exclusive ml-picker">
    <div className="ml-heading">
      <button onClick={plan ? ()=>{ drafts.current[plan.city]=plan; setPlan(null); } : onBack}>← {plan?'여행지 목록':'관심 주제'}</button>
      <button data-do="nav" data-id="home">취소</button>
    </div>
    {!plan ? <>
      <h2 ref={heading} tabIndex={-1}>어디로 떠나세요?</h2>
      <p>도시를 선택하고 내 브리핑에 담을 데이터를 골라보세요.</p>
      <div className="ml-cities">
        {(Object.keys(places) as City[]).map(city=>{
          const [name,local] = places[city];
          const count = travelFacts({...emptyPlan,city},edition).length;
          return <button key={city} onClick={()=>select(city)}>
            <span>{city==='seoul'?'한국':'일본'} · {local}</span>
            <strong>{name} {saved?.city===city && <em>저장됨</em>}</strong>
            <small>{city==='seoul'?'환율 · 환전 비용':city==='tokyo'?'환율 · 날씨'+(edition.tokyo?' · 물가 · 지출':''):'환율 · 환전 비용 · 날씨'}</small>
            <b>데이터 {count}개 <ChevronRight size={16}/></b>
          </button>;
        })}
      </div>
    </> : <>
      <h2 ref={heading} tabIndex={-1}>{places[plan.city][0]}에서 무엇을 확인할까요?</h2>
      <p>첫 번째로 담은 항목이 홈 브리핑의 대표 지표가 됩니다.</p>
      <div className="ml-pick-layout">
        <div className="ml-options">
          {facts.map(f=>{
            const chosen = fields.includes(f.id);
            return <button key={f.id} aria-pressed={chosen} onClick={()=>setPlan({...plan,fields:chosen ? fields.filter(id=>id!==f.id) : [...fields,f.id]})}>
              <span><strong>{f.label}</strong><small>{f.note}</small><small>{f.source}</small></span>
              <FactValue fact={f} city={plan.city}/>
              <em>{chosen?<Check size={16}/>:<Plus size={16}/>}{chosen?'담김':'담기'}</em>
            </button>;
          })}
        </div>
        <div className="ml-basket">
          <h3 aria-live="polite">내 여행 브리핑 · {fields.length}개</h3>
          {fields.length ? <ol>{fields.map((id,i)=><li key={id}>{i+1}. {facts.find(f=>f.id===id)?.label}</li>)}</ol> : <p>필요한 데이터의 ‘담기’를 눌러보세요.</p>}
          <div className="ml-inputs">
            <label>출발일 (선택)<input type="date" value={plan.start} onChange={e=>setPlan({...plan,start:e.target.value})}/></label>
            <label>귀국일 (선택)<input type="date" min={plan.start} value={plan.end} onChange={e=>setPlan({...plan,end:e.target.value})}/></label>
            {plan.city==='tokyo' && edition.tokyo && <label>동행자<select value={plan.companion ?? 'all'} onChange={e=>setPlan({...plan,companion:e.target.value as Plan['companion']})}>
              {Object.entries(companions).map(([id,n])=><option value={id} key={id}>{n[0]}</option>)}
            </select></label>}
          </div>
          {plan.city==='tokyo' && <><small>관련 기사 관심사 (선택)</small><div className="ml-tags" role="group" aria-label="관련 기사 관심사">
            {interests.map(i=><button key={i} aria-pressed={plan.likes?.includes(i) ?? false}
              onClick={()=>setPlan({...plan,likes:plan.likes?.includes(i)?plan.likes.filter(v=>v!==i):[...(plan.likes??[]),i]})}>{i}</button>)}
          </div></>}
          {!canSave(plan,true) && <p role="alert">두 날짜를 순서대로 입력하거나 모두 비워 주세요.</p>}
          {replacing && <p role="alert">저장하면 {places[saved.city][0]} 여행의 날짜·예산·환전 내역이 교체됩니다.</p>}
          <button className="ml-primary" disabled={!fields.length || !canSave(plan,true)} onClick={()=>onSave(plan)}>
            {replacing?'여행 교체하고 저장':'내 브리핑에 저장'} <ArrowRight size={17}/>
          </button>
          <small>이 브라우저에 여행지 한 곳을 저장합니다.</small>
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    </>}
  </section>;
}
