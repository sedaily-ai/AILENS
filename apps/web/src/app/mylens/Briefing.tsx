import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import type { HomeMetric, Reading } from '@/widgets/LivingDashboard/TopicContext';
import { FactValue } from './travel/FactValue';
import { catalog, type TravelFact, type Summary, type Topic } from './reports';
import { comparison, impact, remember, type Visit } from './visit';
import type { Plan } from './travel/trip';

type Props = {
  saved:boolean;
  topic:Topic;
  metric:HomeMetric|null;
  reading?:Reading;
  lead?:TravelFact;
  previous:Visit|null;
  report:Summary;
  plan:Plan;
  onEdit?:()=>void;
  onChoose:(id:Topic)=>void;
};

const visited = new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'});

export function Briefing({metric,lead,saved,topic,reading,previous,report,plan,onChoose,onEdit}:Props) {
  const [unavailable,setUnavailable] = useState(false);
  const candidate = reading ?? report.snapshot;
  const valid = candidate?.date && Number.isFinite(candidate.amount) ? candidate : null;
  const diff = valid && comparison(valid,previous);
  useEffect(()=>{
    if (!saved || !valid || (previous?.key===valid.key && previous.date>valid.date)) return;
    const save = ()=>{
      if (document.visibilityState==='visible') setUnavailable(!remember(topic,valid));
    };
    save();
    document.addEventListener('visibilitychange',save);
    return ()=>document.removeEventListener('visibilitychange',save);
  },[saved,valid,topic,previous]);

  const older = valid && previous?.key===valid.key && previous.date>valid.date;
  const amount = valid && reading ? valid.amount.toLocaleString('ko-KR',{maximumFractionDigits:4})+valid.unit : null;
  const needed = plan.city==='seoul' ? 0 : Math.max(0,Number(plan.budget)-Number(plan.exchanged));
  const calc = topic==='house' ? 'interest' : topic==='exchange' && report.currency!=='JPY' ? 'market' : null;
  return <article className="ml-lead">
    {metric && <button className="ml-star" aria-pressed={metric.rank>=0} data-do="pin" data-id={metric.id} aria-label={metric.label+' 고정'}>
      <Star size={20} fill={metric.rank>=0?'currentColor':'none'}/>
    </button>}
    <div className="ml-eyebrow">{topic==='travel' ? report.title : catalog[topic][0]} · {!saved ? '미리보기' : valid ? '핵심 지표' : '브리핑'}</div>
    <h2>{metric ? <button data-do="detail" data-id={metric.id}>{reading?.label ?? report.label} ›</button> : reading?.label ?? report.label}</h2>
    <div className="ml-current">
      <strong>{lead && !amount ? <FactValue fact={lead} city={plan.city}/> : amount ?? report.value}</strong>
      {diff && <b className={diff.delta>0?'up':diff.delta<0?'down':''}>{diff.change}</b>}
    </div>
    {saved && valid && !diff && !unavailable && <p className="ml-previous">{older ? '지난번보다 오래된 자료라 비교에서 제외했어요.' : '다음 방문부터 이 값과 비교해 드려요.'}</p>}
    {diff && previous && <p className="ml-previous">지난 방문 {visited.format(previous.seen)} · {diff.previous}</p>}
    {!reading && report.change ? <>
      <div className="ml-delta">
        <b className={report.change.delta>0?'up':report.change.delta<0?'down':''}>{report.change.label}</b>
        <span>{report.change.basis}</span>
      </div>
      <details className="ml-method"><summary>계산 기준과 비교 내역</summary><p>{report.note}</p></details>
    </> : <p>{valid && reading ? impact(topic,valid.amount,diff?.delta,needed) : report.note}</p>}
    <small>{valid && reading ? valid.date.replace('T',' ')+' · '+reading.source : report.source}</small>
    {unavailable && <small>이 브라우저에서는 다음 방문을 위한 값을 저장할 수 없습니다.</small>}
    <div className="ml-lead-actions">
      <button data-do="nav" data-id={saved?"reports":"discover"} onClick={()=>onChoose(topic)}>{saved ? "내 리포트 보기" : "이 주제 담기"} <ArrowRight size={16}/></button>
      {onEdit && <button className="ml-edit-choice" onClick={onEdit}>내 조건 변경</button>}
      {topic==='travel' && <button data-do="nav" data-id="destinations">여행지·데이터 편집</button>}
      {calc && <button data-do="calc" data-id={calc}>{topic==='house'?'이자 계산':'환전 계산'}</button>}
      {topic==='travel' && <Link href="/mylens/travel#travel-plan" prefetch={false}>여행 예산 계산</Link>}
    </div>
  </article>;
}
