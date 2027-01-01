import { useContext, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { TopicContext } from '@/widgets/LivingDashboard/TopicContext';
import { digestLead, pendingReport, relatedNews } from './digest';
import type { Card } from './ReportBoard';
import { selectedFacts, type Edition } from './reports';
import { FactValue } from './travel/FactValue';
import { todayKST, type Plan } from './travel/trip';

type Props={cards:Card[];edition:Edition;plan:Plan;back:()=>void;edit:(card:Card)=>void};
export function ReportDigest({cards,edition,plan,back,edit}:Props){
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
  const articles=useContext(TopicContext)?.conditions?.articles;
  const facts=selectedFacts(plan,edition);
  const pending=cards.filter(c=>pendingReport(c.report));
  const ready=cards.filter(c=>!pending.includes(c));
  const lead=digestLead(ready);
  const news=relatedNews(ready,articles);
  const letter=ready.some(c=>c.report.currency==='JPY'||(c.topic==='travel' && plan.city!=='seoul')) && edition.letter;
  return <section className="ml-personal ml-exclusive ml-digest">
    <div className="ml-heading">
      <button onClick={back}><ArrowLeft size={16}/>담은 리포트로</button>
      <span className="ml-kicker">미리보기 · {todayKST()} 작성</span>
    </div>
    <article>
      <header>
        <h2 tabIndex={-1} ref={heading}>나의 경제 브리핑</h2>
        <small>담은 리포트 {cards.length}개 · 지표별 기준일은 아래에서 확인하세요.</small>
        {lead && <p>{lead}</p>}
      </header>
      {ready.map(card=>{
        const {topic,report:r,index}=card;
        const selected=topic==='travel'?facts:[];
        return <section className="ml-story" key={topic+index}>
          <h3>{r.title}</h3>
          <div><span>{r.label}</span><strong>{selected[0]?<FactValue fact={selected[0]} city={plan.city}/>:r.value}</strong></div>
          <p>{r.note}</p>
          {r.rows.length>0 && <dl>{r.rows.map(([name,value],i)=><div key={i}>
            <dt>{name}</dt><dd>{selected[i+1]?<FactValue fact={selected[i+1]} city={plan.city}/>:value}</dd>
          </div>)}</dl>}
          <small>{r.source}</small>
          <div className="ml-actions">
            <Link prefetch={false} href={'/search?q='+encodeURIComponent(r.query)}>관련 기사 찾기 →</Link>
            <button onClick={()=>edit(card)}>조건 변경</button>
          </div>
        </section>;
      })}
      {!!pending.length && <section className="ml-story"><h3>확인이 필요한 항목</h3>
        {pending.map(card=><div key={card.topic+card.index}><span>{card.report.label} · {card.report.unsupported?'관측 지점 없음':'자료 확인 전'}</span>
          <button onClick={()=>edit(card)}>조건 변경 →</button></div>)}
      </section>}
      {(!!news.length || letter) && <section className="ml-story"><h3>이어서 읽기</h3>
        {news.map(({article,label})=><a key={article.link} href={article.link} target="_blank" rel="noopener noreferrer">
          <small>{label} · 서울경제 {article.basis}</small>{article.fact} ↗</a>)}
        {letter && <Link href={letter.path}><small>엔화 관련 레터 · {letter.date}</small>{letter.title} →</Link>}
      </section>}
      <footer>
        <h3>이 브리핑을 어떻게 받아볼까요?</h3>
        <p>이메일과 피클 예시를 비교하고 수신 주기를 골라보세요. 정기 발송은 준비 중입니다.</p>
        <button className="ml-primary" data-do="nav" data-id="delivery"><Mail size={17}/>받아보기 설정</button>
      </footer>
    </article>
  </section>;
}
