import { ExchangeTrend } from './ExchangeTrend';
import { EarningsTable } from './EarningsTable';
import { ReportDigest } from './ReportDigest';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Plus, Trash2, Pencil, ArrowRight } from 'lucide-react';
import { art } from '@/widgets/LivingDashboard/topicArt';
import { FactValue } from './travel/FactValue';
import type { Plan } from './travel/trip';
import { topicOrder as order, selectedFacts, type Edition, catalog, type Summary, type Topic } from './reports';
import { supportsExtras } from './collection';

export type Card={topic:Topic;report:Summary;index:number};
type Props={
  plan:Plan; edition:Edition; cards:Card[]; selected:Topic[]; letter?:{path:string;title:string};
  edit:(topic:Topic,index:number)=>void; remove:(card:Card)=>void;
  error:string; notice:string;
};

const icon=(id:Topic)=><svg aria-hidden="true" viewBox="0 0 40 40" dangerouslySetInnerHTML={{__html:art[id==='travel'?'yen':id]}}/>;

export function ReportBoard({plan,edition,cards,selected,letter,edit,remove,error,notice}:Props){
  const [confirm,setConfirm]=useState('');
  const [preview,setPreview]=useState(false);
  const [open,setOpen]=useState('');
  const previewButton=useRef<HTMLButtonElement>(null);
  const restoreFocus=useRef(false);
  useEffect(()=>{
    if(!preview && restoreFocus.current){
      previewButton.current?.focus();
      restoreFocus.current=false;
    }
  },[preview]);
  if(preview && cards.length) return <ReportDigest cards={cards} plan={plan} edition={edition}
    back={()=>{restoreFocus.current=true;setPreview(false);}} edit={card=>edit(card.topic,card.index)}/>;
  return <section className="ml-personal ml-exclusive ml-board" data-empty={!cards.length}>
    <div className="ml-heading">
      <h2>내 리포트{!!cards.length && <span>{cards.length}개</span>}</h2>
      <div className="ml-actions">
        {!!cards.length && <>
          <button data-do="nav" data-id="discover">관심사 편집</button>
          <button data-do="nav" data-id="delivery">받아보기</button>
          <button ref={previewButton} className="ml-primary" onClick={()=>setPreview(true)}>브리핑 미리보기 <ArrowRight size={17}/></button>
        </>}
      </div>
    </div>
    {!cards.length && <p>첫 리포트를 만들어 보세요. 주제를 고르면 내 조건에 맞는 숫자를 미리 볼 수 있어요.</p>}
    <div className="ml-shelf" role="group" aria-label="주제별 리포트 담기">
      {order.map(id=>{
        const count=cards.filter(x=>x.topic===id).length;
        const add=!selected.includes(id)||supportsExtras(id);
        return <button key={id} onClick={()=>edit(id,add?-2:-1)}
          aria-label={catalog[id][0]+(add?' 담기':' 편집')+(count?', 저장한 리포트 '+count+'개':'')}>
          {icon(id)}<span>{catalog[id][0]}{!cards.length?<small>{catalog[id][1]}</small>:count>0 && <small>{count}개</small>}</span>
          {add?<Plus size={16}/>:<Pencil size={15}/>}
        </button>;
      })}
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}

    <div className="ml-cards">
      {cards.map(card=>{
        const {topic,report:r,index}=card;
        const key=topic+index;
        const facts=topic==='travel'?selectedFacts(plan,edition):[];
        const japan=topic==='travel'||r.currency==='JPY';
        return <article className="ml-tile" data-unavailable={r.unsupported} key={key}>
          <div className="ml-tile-title">
            {icon(topic)}<h3>{r.title}</h3>
            <button aria-label={r.label+' 빼기'} onClick={()=>setConfirm(key)}><Trash2 size={17}/></button>
          </div>
          <p className="ml-tile-label">{r.label}</p>
          <strong>{facts.length?<FactValue fact={facts[0]} city={plan.city}/>:r.value}</strong>
          {r.change ? <div className="ml-difference">
            <b className={r.change.delta>0?'up':r.change.delta<0?'down':''}>{r.change.label}</b>
            <span>{r.change.basis}</span>
          </div> : <p className="ml-tile-note">{r.note}</p>}
          <small>{r.source}</small>
          {confirm===key ? <div className="ml-actions">
            <span>이 리포트를 뺄까요?</span><button onClick={()=>setConfirm('')}>취소</button>
            <button onClick={()=>{remove(card);setOpen('');setConfirm('');}}>빼기</button>
          </div> : <div className="ml-actions">
            <button onClick={()=>edit(topic,index)}>{r.unsupported?'다른 지표 선택':'조건 변경'}</button>
            <button aria-expanded={open===key} aria-controls={'report-'+key} onClick={()=>setOpen(open===key?'':key)}>
              {open===key?'접기':'상세 보기'}<ChevronDown size={16}/>
            </button>
          </div>}
          <div className="ml-tile-detail" id={'report-'+key} hidden={open!==key}>
            {open===key && r.trend && <ExchangeTrend {...r.trend} label="선택 금액"/>}
            {r.change && <p>{r.note}</p>}
            {r.rows.map(([label,value],i)=><div key={i}>{label} {facts[i+1]?<FactValue fact={facts[i+1]} city={plan.city}/>:<b>{value}</b>}</div>)}
            <nav aria-label={r.label+' 관련 콘텐츠'}>
              <Link prefetch={false} href={'/search?q='+encodeURIComponent(r.query)}>관련 기사</Link>
              {japan ? <Link href="/mylens/travel">여행 리포트</Link> :
                topic==='exchange'?<Link href="/mylens/indicators/usd-krw">환율 보기</Link> :
                <button data-do="nav" data-id={topic}>브리핑</button>}
              {japan && letter && <Link href={letter.path} title={letter.title}>관련 레터</Link>}
            </nav>
          </div>
        </article>;
      })}
      {cards.length===1 && <div className="ml-suggestions">
        <h3>함께 담아볼까요?</h3>
        {supportsExtras(cards[0].topic) && <button onClick={()=>edit(cards[0].topic,-2)}>
          <Plus size={16}/>{{exchange:'다른 통화·금액 비교',house:'다른 지역·대출 비교',stocks:'다른 종목·실적 비교'}[cards[0].topic]}
        </button>}
        {order.filter(id=>id!==cards[0].topic).slice(0,3).map(id=>
          <button key={id} onClick={()=>edit(id,-2)}>{icon(id)} {catalog[id][0]}<Plus size={16}/></button>)}
      </div>}
    </div>
    <EarningsTable reports={cards.map(c=>c.report)} add={()=>edit('stocks',-2)}/>
    <small>이 브라우저에 저장됩니다. <Link href="/letter">서울경제 레터 둘러보기 →</Link></small>
  </section>;
}
