'use client';

import { TopicContext, type Conditions } from '@/widgets/LivingDashboard/TopicContext';
import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { ChartNoAxesCombined, Check, House, MapPin, Plane, Wallet, ArrowLeftRight, ArrowRight } from 'lucide-react';
import { day, emptyPlan, readTrip, todayKST, travelKey, type Plan } from './travel/trip';
import { catalog, selectedFacts, topicReport, topicIds, topicOrder, type Edition, type Topic, type Summary } from './reports';
import { forgetVisit, loadVisit } from './visit';
import { FactValue } from './travel/FactValue';
import { TravelPicker } from './travel/TravelPicker';
import { ReportBoard, type Card } from './ReportBoard';
import { collectionKey, extraFor, readExtras, supportsExtras, withChoice, type Extra } from './collection';
import { TopicConditions } from './TopicConditions';
import { TopicButtons, TopicFocus } from './TopicFocus';
import { TopicDirectory } from './TopicDirectory';
import { DeliveryPreview } from './DeliveryPreview';

const key = 'lens.interests.v1';
const icons = { travel:Plane, house:House, stocks:ChartNoAxesCombined, town:MapPin, wallet:Wallet, exchange:ArrowLeftRight };
function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter(v => v !== item) : [...list, item];
}
function restore() {
  try {
    const raw = localStorage.getItem(key);
    const saved = readTrip();
    const values = raw && JSON.parse(raw);
    const selection = topicIds.filter(id => Array.isArray(values) && values.includes(id) && (id !== 'travel' || !!saved));
    return { saved, selection };
  } catch { return { saved: null, selection: [] }; }
}
function subscribe(update: () => void) {
  window.addEventListener('mylens-view',update);
  return () => window.removeEventListener('mylens-view',update);
}
function view() { return location.hash.slice(1) || 'home'; }
export function PersonalHome({edition}: {edition:Edition}) {
  const page = useSyncExternalStore(subscribe,view,()=>'home');
  // 같은 화면에서 주제를 오가도 기준값은 이번 방문 시작 시점으로 유지한다.
  const [previous,setPrevious] = useState(()=>Object.fromEntries(topicIds.map(id=>[id,loadVisit(id)])));
  const [notice,setNotice] = useState('');
  const [choice,setChoice] = useState<Topic>();
  useEffect(()=>{
    if(!notice) return;
    const timer=setTimeout(()=>setNotice(''),2600);
    return ()=>clearTimeout(timer);
  },[notice]);
  useEffect(()=>subscribe(()=>{
    if (view()==='home') setChoice(undefined);
    const {selection} = restore();
    setPrevious(prev=>Object.fromEntries(Object.entries(prev).filter(([key])=>selection.some(id=>id===key))));
  }),[]);
  if (page === 'home') {
    const {selection,saved} = restore();
    return <>
      <TopicFocus onAdd={id=>{
        try {
          localStorage.setItem(key,JSON.stringify(Array.from(new Set([...selection,id]))));
          localStorage.setItem('lens.last-topic',id);
          setNotice(catalog[id][0]+' 조건을 내 브리핑에 담았어요.');
        } catch {setNotice('주제 저장에 실패했어요. 브라우저 저장소를 확인해 주세요.');}
      }} previous={previous} picked={selection} plan={saved?.plan ?? emptyPlan} edition={edition} onChoose={setChoice}/>
      {notice && <p role="status">{notice}</p>}
      <TopicDirectory/>
    </>;
  }
  return <HomeView key={page} page={page} edition={edition} initial={choice}/>;
}

function ReportCard({report, topic, plan, edition}: {edition:Edition; report:Summary; topic:Topic; plan:Plan}) {
  const travel = topic === 'travel';
  const facts = travel ? selectedFacts(plan,edition) : [];
  const remaining = day(plan.start)-day(todayKST());
  const japan = travel && plan.city !== 'seoul';
  return <article className="ml-paper" data-japan={japan} aria-live="polite">
    <div className="ml-paper-head">
      <span>리포트 미리보기{travel && remaining > 0 ? ' · D-'+remaining : ''}</span>
      <h3>{report.title} 리포트</h3>
    </div>
    <div className="ml-paper-body">
      <p>{report.label}</p>
      <strong>{facts.length ? <FactValue fact={facts[0]} city={plan.city}/> : report.value}</strong>
      <p>{report.note}</p>
      {!!report.rows.length && <dl>{report.rows.map(([name,value],i) =>
        <div key={i}><dt>{name}{facts[i+1] && <small>{facts[i+1].source}</small>}</dt><dd>{facts[i+1] ? <FactValue fact={facts[i+1]} city={plan.city}/> : value}</dd></div>)}</dl>}
      <small>{report.source}</small>
      {travel && !plan.fields?.length && plan.city==='tokyo' && day(plan.end)-day(plan.start)===3 &&
        <small>항목별 응답자가 달라 각 중앙값의 합은 총지출 중앙값과 다릅니다.</small>}
      {travel && plan.city === 'tokyo' && !!plan.likes?.length && <p>관심 주제 · {plan.likes.join(' · ')}</p>}

    </div>
  </article>;
}

function HomeView({edition,page,initial}: {edition:Edition; page:string; initial?:Topic}) {
  const [profile, setProfile] = useState(restore);
  const suggested = page==='discover' && !profile.selection.length && initial;
  const [picked, setPicked] = useState<Topic[]>(suggested && suggested!=='travel' ? [suggested] : profile.selection);
  const plan = profile.saved?.plan ?? emptyPlan;
  const [focus, setFocus] = useState<Topic>(initial && picked.includes(initial) ? initial : picked[0] ?? 'house');
  const [details,setDetails] = useState(page==='destinations' || suggested==='travel');
  const [error,setError] = useState('');
  const travel = picked.includes('travel');
  const dashboard = useContext(TopicContext);
  const [setup,setSetup] = useState<Exclude<Topic,'travel'>>();
  const [extras,setExtras]=useState(readExtras);
  const [editIndex,setEditIndex]=useState(-1);
  const [notice,setNotice]=useState('');
  const editingExtra=editIndex>=0?extras[editIndex]:undefined;
  const controls = picked.includes(focus) && focus!=='travel' &&
    <button className="ml-edit-choice" onClick={()=>setSetup(focus)}>내 조건 변경 →</button>;
  const reports = picked.map(id => topicReport(id,plan,edition,dashboard));
  const [showDelivery,setShowDelivery] = useState(false);
  const focused = reports[picked.indexOf(focus)] ?? topicReport(focus,plan,edition,dashboard);
  const cards:Card[]=picked.flatMap((topic,i)=>{
    const primary={topic,index:-1,report:reports[i]};
    const c=dashboard?.conditions;
    if(!c) return [primary];
    return [primary,...extras.flatMap((extra,index)=>extra.topic===topic?
      [{topic,index,report:topicReport(topic,plan,edition,{...dashboard,conditions:withChoice(c,extra)})}]:[])];
  });
  const allReports=cards.map(card=>card.report);
  function storeExtras(next:Extra[]) {
    localStorage.setItem(collectionKey,JSON.stringify(next));
    setExtras(next);
  }
  function applyPrimary(change:Partial<Conditions>){
    const detail={...change,saved:false};
    dashboard?.slot.dispatchEvent(new window.CustomEvent('select-condition',{detail}));
    return detail.saved;
  }
  function saveCard(change:Partial<Conditions>){
    if(!setup || !dashboard?.conditions) return false;
    const item=extraFor(setup,change);
    const adding=editIndex===-2;
    const secondary=editIndex>=0 || (adding && picked.includes(setup));
    if(item && cards.some(card=>card.topic===setup && card.index!==editIndex &&
      JSON.stringify(card.index<0?extraFor(setup,dashboard.conditions!):extras[card.index])===JSON.stringify(item))){
      return '이미 담은 조건이에요. 다른 조건을 선택해 주세요.';
    }
    try {
      if(secondary){
        if(!item) return false;
        storeExtras(adding?[...extras,item]:extras.map((x,i)=>i===editIndex?item:x));
      } else {
        if(!applyPrimary(change)) return false;
        if(adding && !finish([...picked,setup])) return false;
      }
      setNotice(catalog[setup][0]+(adding?' 리포트를 담았어요.':' 조건을 변경했어요.'));
      setSetup(undefined);
      setError('');
      return true;
    } catch { return false; }
  }
  function removeCard({topic,index}:Card){
    try {
      const promoted=index<0?extras.findIndex(x=>x.topic===topic):index;
      if(promoted>=0){
        if(index<0 && !applyPrimary(extras[promoted].choice)) throw new Error();
        storeExtras(extras.filter((_,i)=>i!==promoted));
      } else if(!finish(picked.filter(id=>id!==topic))) return;
      setNotice(catalog[topic][0]+' 리포트를 뺐어요.');
    } catch {setError('삭제하지 못했어요. 브라우저 저장 공간을 확인해 주세요.');}
  }
  function finish(selected: Topic[], trip?:Plan) {
    const plan = trip ?? profile.saved?.plan ?? emptyPlan;
    const previous = profile.saved;
    try {
      if (selected.includes('travel')) {
        const quote = previous?.plan.city === plan.city ? previous.quote : null;
        localStorage.setItem(travelKey, JSON.stringify({plan,quote,ja:previous?.ja}));
      }
      if (trip) localStorage.setItem("lens.last-topic","travel");
      localStorage.setItem(key,JSON.stringify(selected));
      if(extras.some(x=>!selected.includes(x.topic))) storeExtras(extras.filter(x=>selected.includes(x.topic)));
      for (const topic of profile.selection) if (!selected.includes(topic)) forgetVisit(topic);
    } catch {
      setError('이 브라우저에서 저장할 수 없어요. 저장소 설정을 확인해 주세요.');
      return;
    }
    setError('');
    setPicked(selected);
    setFocus(selected[0] ?? 'travel');
    setProfile(restore());
    setDetails(false);
    if(page!=='reports') location.hash = trip || !selected.length ? '' : 'reports';
    return true;
  }
  if (details || (setup && dashboard?.conditions)) return <>
    <div className="ml-focus">
      <div className="ml-choices" role="group" aria-label="관심 주제 전환">
        <TopicButtons picked={picked} active={setup ?? 'travel'} select={id=>{
          setError('');
          if(id!==setup) setEditIndex(page==='reports' && (!picked.includes(id)||supportsExtras(id))?-2:-1);
          if(id==='travel') { setDetails(true); setSetup(undefined); }
          else setSetup(id);
        }}/>
      </div>
    </div>
    {setup && dashboard?.conditions && <section className="ml-personal ml-exclusive">
      <TopicConditions key={setup} editing={editIndex!==-2 && profile.selection.includes(setup)} topic={setup} slot={dashboard.slot} edition={edition}
        conditions={editingExtra?withChoice(dashboard.conditions,editingExtra):dashboard.conditions}
        onSave={page==='reports'?saveCard:undefined}
        onCancel={()=>setSetup(undefined)} onDone={()=>{
          const next=picked.includes(setup)?picked:[...picked,setup];
          finish(next);
          setFocus(setup);
          setSetup(undefined);
        }}/>
      {error && <p role="alert">{error}</p>}
    </section>}
    {details && <div hidden={!!setup}>
      <TravelPicker edition={edition} saved={profile.saved?.plan} error={error}
        onBack={()=>setDetails(false)}
        onSave={trip=>finish(travel ? picked : [...picked,'travel'],trip)}/>
    </div>}
  </>;
  if (page === 'delivery') return <section className="ml-personal ml-exclusive"><DeliveryPreview reports={allReports} sample={focused}/></section>;
  if(page==='reports') return <ReportBoard plan={plan} edition={edition} cards={cards} selected={picked}
    letter={plan.city!=='seoul'?edition.letter:undefined} notice={notice} error={error}
    remove={removeCard} edit={(topic,index)=>{
      setError('');setNotice('');setEditIndex(index);
      if(topic==='travel') setDetails(true);
      else setSetup(topic);
    }}/>;
  if(page!=='discover' && page!=='destinations') return null;
  return <section className="ml-personal ml-exclusive">
    <div className="ml-split">
      <div>
        <div className="ml-heading">
          <span className="ml-kicker">관심사 선택 · {picked.length}개 선택</span>
          <button data-do="nav" data-id="home">취소</button>
        </div>
        <h2>요즘 어떤 일에 관심이 있으세요?</h2>
          <p>새 주제를 누르면 조건을 고를 수 있어요. 담은 주제를 다시 누르면 선택이 해제돼요.</p>
          <div className="ml-topics">{topicOrder.map(id=>{
            const Icon=icons[id];
            const active=picked.includes(id);
            return <button key={id} aria-pressed={active} onClick={()=>{
              if (!active && id!=='travel') return setSetup(id);
              if (id==='travel' && !active) return setDetails(true);
              const next=toggle(picked,id);
              setPicked(next); setFocus(active ? next[0] ?? 'house' : id);
            }}>
              <Icon size={23}/><span>{catalog[id][0]}<small>{catalog[id][1]}</small></span>
              {active && <Check size={17}/>}
            </button>;
          })}</div>
        <div className="ml-actions">
          {travel && <button onClick={()=>setDetails(true)}>여행지·데이터 편집</button>}
          <button className="ml-primary" disabled={!picked.length && !profile.selection.length} onClick={()=>finish(picked)}>
            {picked.length?picked.length+'개 주제 저장':'관심사 해제'} <ArrowRight size={17}/>
          </button>
        </div>
        <small>{!travel && profile.selection.includes('travel')?'여행을 홈에서 숨겨도 예산은 리포트에 남아요.':'이 브라우저에 주제와 마지막 지표를 저장합니다. 지난 방문 비교는 30일 이내에만 제공해요.'}</small>
        {error && <p role="alert">{error}</p>}
      </div>
      <div>
        {picked.length>0 ? <>
        {controls}
        <ReportCard edition={edition} topic={focus} report={focused} plan={plan}/>
        <button className="ml-more" aria-expanded={showDelivery} onClick={()=>setShowDelivery(!showDelivery)}>
          {showDelivery?'수신 예시 접기 ↑':'이메일·피클로 받으면 어떻게 보이나요? ↓'}
        </button>
        </> : <p>궁금한 주제를 고르면 여기에 내 조건에 맞는 리포트가 표시됩니다.</p>}
      </div>
    </div>
    {showDelivery && picked.length>0 && <DeliveryPreview draft reports={allReports} sample={focused}/>}
  </section>;
}
