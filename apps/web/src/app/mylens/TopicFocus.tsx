import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { TopicContext } from '@/widgets/LivingDashboard/TopicContext';
import { art } from '@/widgets/LivingDashboard/topicArt';
import { topicOrder as topics, catalog, selectedFacts, topicReport, topicMetrics, type Edition, type Topic } from './reports';
import { FactValue } from './travel/FactValue';
import { TopicConditions } from './TopicConditions';
import { ExchangeTrend } from './ExchangeTrend';
import { Briefing } from './Briefing';
import type { Visit } from './visit';
import { day, places, todayKST, type Plan } from './travel/trip';

function lastTopic() {
  try { return localStorage.getItem('lens.last-topic'); } catch { return null; }
}

type Props = {
  onAdd:(id:Topic)=>void;
  previous:Partial<Record<Topic, Visit|null>>;
  picked:Topic[];
  plan:Plan;
  edition:Edition;
  onChoose:(id:Topic)=>void;
};

export function TopicFocus({picked,plan,edition,onChoose,previous,onAdd}:Props) {
  const dashboard = useContext(TopicContext);
  const [active,setActive] = useState<Topic|'pins'>(()=>{
    const last = lastTopic();
    return picked.find(id=>id===last) ?? picked[0] ?? 'house';
  });
  const [started,setStarted] = useState(picked.length>0);
  const [editing,setEditing] = useState(false);
  const saved = picked.length > 0;

  const start = useRef<{x:number;y:number}|null>(null);
  const focus = started && active!=='pins' ? active : null;
  const tracked = !!focus && picked.includes(focus);
  const hasTrip = picked.includes('travel');
  const slot = dashboard?.slot;
  useEffect(()=>{
    if (!slot) return;
    if (tracked && focus) {
      try { localStorage.setItem('lens.last-topic',focus); } catch { /* 세션 내에서만 선택 */ }
    }
    slot.dispatchEvent(new window.CustomEvent('briefing-topic',{detail:focus ? topicMetrics[focus] : []}));
  },[slot,focus,tracked]);
  if (!dashboard) return null;
  const {metrics} = dashboard;
  const pins = metrics.filter(m=>m.rank>=0).sort((a,b)=>a.rank-b.rank);
  const yenExchange=focus==='exchange' && dashboard.conditions?.currency==='JPY';
  const visible = yenExchange ? [] : active==='pins' ? pins : topicMetrics[active].flatMap(id=>metrics.filter(m=>m.id===id));
  const preferred=focus==='town' ? dashboard.conditions?.townMetric : focus==='stocks' && dashboard.conditions?.stockMetric==='disclosure' ? 'disclosure' : null;
  if(preferred) visible.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
  const guided = dashboard.conditions && focus && focus!=='travel' && (!tracked||editing);
  const report = focus ? topicReport(focus,plan,edition,dashboard) : null;
  const basket = focus==='wallet' && dashboard.conditions?.basket ? report : null;
  const trip = focus==='travel' ? report : null;
  const tokyo = plan.city==='tokyo' && edition.tokyo;
  const days = day(plan.start)-day(todayKST());
  const chosen = trip ? selectedFacts(plan,edition) : [];
  const custom = dashboard.conditions && (focus==='house' || focus==='exchange' ||
    (focus==='stocks' && dashboard.conditions.stockMetric!=='profit' && dashboard.conditions.stockMetric) ||
    (focus==='wallet' && dashboard.conditions.basket));
  const reading = trip && plan.city!=='seoul' && edition.yen && (!chosen.length || chosen[0].id==='yen')
    ? {key:'yen',label:'100엔 매매기준율',date:edition.yen.date,amount:edition.yen.now,unit:'원',source:'한국은행 ECOS'}
    : custom ? undefined : visible[0]?.reading;
  const leadMetric = focus && visible.length>1 && (focus==='town' || preferred==='disclosure' || (reading && visible[0]?.reading===reading)) ? visible[0] : null;
  const yenAmount=
    trip && plan.city!=='seoul' && chosen.some(f=>f.id==='yen'||f.id==='cost')
      ? (plan.budget ? Math.max(0,Number(plan.budget)-Number(plan.exchanged)) : 100000) : 0;
  const travelIntro = trip && !tracked;
  const overview = tracked && !guided;
  const others = overview ? picked.filter(id=>id!==focus).map(id=>({
    id, item:topicReport(id,plan,edition,dashboard)
  })) : [];
  const choices = <div className="ml-choices" role="group" aria-label="주제별 지표">
      <TopicButtons explain={!started} picked={picked} active={focus} destinationLink={!hasTrip}
        travelLabel={hasTrip ? places[plan.city][0]+' 여행'+(days>0?' D-'+days:days===0?' D-Day':'') : undefined}
        select={id=>{
          if (overview && (hasTrip || id!=='travel')) slot?.querySelector<HTMLElement>('h1')?.focus();
          setStarted(true);
          setEditing(false);
          if(hasTrip || id!=='travel') setActive(id);
        }}/>
      {(pins.length>0 || active==='pins') && <button aria-pressed={active==='pins'} onClick={()=>{setStarted(true);setEditing(false);setActive('pins')}}><span>고정 지표 {pins.length}</span></button>}
    </div>;
  return createPortal(<div className="ml-focus" data-topic={started?active:'start'} data-saved={saved}>
    <div className="home-heading">
      <h1 id="interestsTitle" tabIndex={-1}>{saved ? '나의 브리핑' : '어떤 주제가 궁금하세요?'}</h1>
      {saved && <time dateTime={todayKST()}>{new Date().toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Seoul'})}</time>}
      {saved && <button data-do="nav" data-id="discover">주제 편집 →</button>}
    </div>
    {!started && <p className="ml-prompt">주제를 고른 뒤 지역이나 금액을 정해 보세요. 담아둔 결과는 다음 방문에도 볼 수 있어요.</p>}
    {!overview && choices}
    {!started ? null :
    guided && dashboard.conditions ? <TopicConditions editing={tracked} key={focus} topic={focus} slot={dashboard.slot} edition={edition} conditions={dashboard.conditions}
      onCancel={()=>{setEditing(false);if(!saved)setStarted(false);else if(!tracked)setActive(picked[0]);}} onDone={()=>{setEditing(false);onAdd(focus);}}/> : <>
    <div key={active} className={focus ? 'ml-brief-layout' : undefined} aria-live="polite"
      onTouchStart={e=>{
        const touch = e.touches[0];
        start.current = e.touches.length===1 && !(e.target as Element).closest('button,a')
          ? {x:touch.clientX,y:touch.clientY} : null;
      }}
      onTouchCancel={()=>{ start.current = null; }}
      onTouchEnd={e=>{
        const origin = start.current;
        start.current = null;
        if (!origin || !focus || topics.length<2) return;
        const touch = e.changedTouches[0];
        const dx = touch.clientX-origin.x;
        if (Math.abs(dx)<60 || Math.abs(dx)<2*Math.abs(touch.clientY-origin.y)) return;
        const next = topics.indexOf(focus)+(dx<0?1:-1);
        if (topics[next]) setActive(topics[next]);
      }}>
    {travelIntro ? <article className="ml-lead">
      <div className="ml-eyebrow">여행 준비</div>
      <h2>어디로 떠나세요?</h2>
      <p>{Object.values(places).map(place=>place[0]).join(' · ')}</p>
      <div className="ml-lead-actions"><button data-do="nav" data-id="destinations">여행지 선택하기 →</button></div>
    </article> : <>
    {focus && report && <Briefing metric={leadMetric} lead={chosen[0]} saved={tracked} key={focus} topic={focus} reading={reading} previous={tracked ? previous[focus] ?? null : null} report={report} plan={plan} onChoose={onChoose}
      onEdit={tracked && focus!=='travel' ? ()=>setEditing(true) : undefined}/>}
    <div className="ml-side">
      {report?.trend && <ExchangeTrend {...report.trend} label="선택 금액"/>}
      {!!yenAmount && edition.yen && <ExchangeTrend currency="JPY" quote={edition.yen} amount={yenAmount}
        label={plan.budget?'남은 환전액':'예시'} fee={0}/>}
      {others.length>0 && <section className="ml-watch">
        <h2>함께 담은 주제</h2>
        {others.map(({id,item})=><button key={id} className="ml-stat" onClick={()=>{
          setActive(id);
          slot?.querySelector<HTMLElement>('h1')?.focus();
        }}>
          <svg viewBox="0 0 40 40" aria-hidden="true" dangerouslySetInnerHTML={{__html:art[id==='travel'?'yen':id]}}/>
          <span>{item.label}<small>{item.change?.basis ?? item.source}</small></span>
          <strong>{item.value}{item.change && <small className={item.change.delta>0?'up':item.change.delta<0?'down':''}>{item.change.label}</small>}</strong>
        </button>)}
      </section>}
      <details className="ml-related" key={active} open={!others.length}>
      <summary>{active==='pins'?'고정 지표':basket?'품목별 금액과 경제 지표':trip?'여행 데이터와 예산':'함께 볼 지표'}</summary>
      <div className="ml-metrics">
      {basket && <>
        <h2>내 장바구니 · 품목별 금액</h2>
        {basket.rows.map(([label,value])=><div className="ml-stat ml-sub" key={label}><span>{label}</span><b>{value}</b></div>)}
      </>}
      {basket && <h2>함께 볼 경제 지표</h2>}
      {chosen.length ? <>
        {chosen.slice(1).map(f=><div className="ml-stat" key={f.id}>
          <span>{f.label}<small>{f.note} · {f.source}</small></span><FactValue fact={f} city={plan.city}/>
        </div>)}
        <p>대표 지표 · {chosen[0].label}</p>
      </> : <>
      {trip && tokyo && <Link className="ml-stat" prefetch={false} href="/mylens/travel">
        <span>{!saved && '예시 · '}{trip.label}<small>{trip.source}</small></span><strong>{trip.value}</strong>
      </Link>}
      {trip && trip.rows.map(([label,value])=><div className="ml-stat ml-sub" key={label}><span>{label}</span><b>{value}</b></div>)}
      {trip && <p>{trip.note}{edition.tokyo && plan.city==='tokyo' && day(plan.end)-day(plan.start)===3 && ' 항목별 중앙값의 합은 총지출 중앙값과 다릅니다.'}</p>}
      {trip && !tokyo && <Link className="ml-stat" prefetch={false} href="/mylens/travel">
        <span>{trip.title}<small>{plan.start ? plan.start+' ~ '+plan.end : '날짜와 예산을 추가해 여행 비용을 확인하세요.'}</small></span>리포트 →
      </Link>}
      </>}

      {yenExchange && <div className="ml-stat"><span>100엔 매매기준율<small>{edition.yen?.date} · 한국은행 ECOS</small></span><strong>{edition.yen?edition.yen.now+'원':'확인 전'}</strong></div>}
      {yenExchange && edition.yen?.previous && <div className="ml-stat"><span>직전 관측일 환율<small>{edition.yen.previous.date} · 100엔 기준</small></span><strong>{edition.yen.previous.value}원</strong></div>}
      {focus==='exchange' && !yenExchange && edition.points['usd-krw']?.[1] && <Link className="ml-stat" prefetch={false} href="/mylens/indicators/usd-krw">
        <span>직전 관측일 환율<small>{edition.points['usd-krw'][1].basis} · 한국은행 ECOS</small></span><strong>{edition.points['usd-krw'][1].value}</strong>
      </Link>}
      {visible.filter(m=>m!==leadMetric).map(m=><div className="ml-metric" key={m.id}>
        <button className="ml-stat" data-do="detail" data-id={m.id}>
          <svg viewBox="0 0 40 40" aria-hidden="true" dangerouslySetInnerHTML={{__html:art[m.icon as keyof typeof art] || art.wallet}}/>
          <span>{basket && m.id==='basket'?'서울 전체 조사 품목 합계':m.label}<small>{m.basis}</small></span>
          <strong className={m.tone}>{m.value}</strong>
        </button>
        <button className="ml-star" aria-pressed={m.rank>=0} data-do="pin" data-id={m.id} aria-label={m.label+' 고정'}>
          <Star size={19} fill={m.rank>=0 ? 'currentColor' : 'none'}/>
        </button>
      </div>)}
      {active==='pins' && !pins.length && <p>주제에서 별표를 누르면 여기에 모입니다.</p>}
      </div>
      </details>
    </div>
    </>}
    </div>
    {!travelIntro && <div className="ml-focus-links">
      {active==='pins' ? <button data-do="editPins">고정 지표 편집 →</button> :
        report && <Link href={'/search?q='+encodeURIComponent(report.query)} prefetch={false}>{report.query} 관련 기사 찾기 →</Link>}
      {trip && edition.letter && plan.city!=='seoul' && <Link prefetch={false} href={edition.letter.path}>레터 · {edition.letter.title}</Link>}
      {saved && <button data-do="nav" data-id="delivery">받아보기</button>}
    </div>}
    </>}
    {overview && <section className="ml-explore"><h2>주제별로 보기</h2>{choices}</section>}
  </div>,dashboard.slot);
}

export function TopicButtons({picked,active,select,destinationLink,travelLabel,explain}:{
  picked:Topic[]; active:Topic|null; select:(topic:Topic)=>void; destinationLink?:boolean; travelLabel?:string; explain?:boolean;
}) {
  return topics.map(id=>{
    const link=id==='travel' && destinationLink;
    return <button key={id} data-topic-id={id} aria-label={picked.includes(id)?(id==='travel' && travelLabel || catalog[id][0])+' · 담은 주제':undefined} aria-pressed={active===id}
      data-do={link?'nav':undefined} data-id={link?'destinations':undefined} onClick={()=>select(id)}>
      <svg viewBox="0 0 40 40" aria-hidden="true" dangerouslySetInnerHTML={{__html:art[id==='travel'?'yen':id]}}/>
      <span>{id==='travel' && travelLabel ? travelLabel : catalog[id][0]}{explain && <small>{catalog[id][1]}</small>}</span>
    </button>;
  });
}
