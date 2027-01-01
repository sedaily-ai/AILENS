import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { art } from '@/widgets/LivingDashboard/topicArt';

type Question = [label:string, href:string] | [label:string, action:'calc'|'detail'|'nav', id:string];
const directory: {icon:keyof typeof art; title:string; questions:Question[]}[] = [
  {icon:'wallet', title:'내 지갑', questions:[
    ['내 지갑 브리핑', 'nav','wallet'],
    ['물가는 얼마나 올랐나요?', '/mylens/trends#prices'],
    ['원·달러 환율은 얼마인가요?', '/mylens/indicators/usd-krw'],
  ]},
  {icon:'stocks', title:'내 종목', questions:[
    ['내 종목 실적은 어떤가요?', 'nav','stocks'],
    ['기업별 영업이익은?', '/mylens/trends#earnings'],
  ]},
  {icon:'town', title:'우리 동네', questions:[
    ['지금 동네가 붐비나요?', 'nav','town'],
    ['휘발유 가격은 얼마인가요?', '/mylens/indicators/fuel'],
  ]},
  {icon:'house', title:'내 집', questions:[
    ['내 집 브리핑', 'nav','house'],
    ['집값은 어떻게 변했나요?', '/mylens/trends#housing'],
  ]},
  {icon:'calculator', title:'계산기', questions:[
    ['한 달 대출 이자는 얼마일까요?', 'calc','interest'],
    ['달러 환전 수수료까지 얼마죠?', 'calc','market'],
  ]},
  {icon:'tax', title:'세금·혜택', questions:[
    ['어떤 세금 혜택이 있나요?', 'detail','benefits'],
    ['이번 달 주요 일정은?', 'nav','calendar'],
  ]},
  {icon:'yen', title:'여행 준비', questions:[
    ['여행지별 데이터 담기', 'nav', 'destinations'],
    ['여행 예산 계산하기', '/mylens/travel#travel-plan'],
  ]},
  {icon:'fish', title:'수산물', questions:[
    ['방어 가격은 얼마나 달라졌나요?', '/mylens/yellowtail#prices'],
    ['월별 방어 가격은 어떤가요?', '/mylens/yellowtail#season'],
  ]},
];

function QuestionLink({question:[label,target,id]}: {question:Question}) {
  const content = <>{label}<ArrowRight size={15} aria-hidden="true"/></>;
  if (!id) return <Link href={target} prefetch={false}>{content}</Link>;
  if (target==='nav') return <a href={'/mylens#'+id} data-do="nav" data-id={id}>{content}</a>;
  return <button data-do={target} data-id={id}>{content}</button>;
}

export function TopicDirectory() {
  const [open,setOpen] = useState<string|null>(null);
  const closeOnTap = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!open) return;
    function dismiss(event:PointerEvent) {
      if (grid.current && !event.composedPath().includes(grid.current)) setOpen(null);
    }
    function escape(event:KeyboardEvent) {
      if (event.key !== 'Escape') return;
      const trigger = grid.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]');
      if (trigger?.parentElement?.contains((trigger.getRootNode() as ShadowRoot).activeElement)) trigger.focus();
      setOpen(null);
    }
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('keydown',escape);
    };
  },[open]);

  return <section className="ml-personal ml-directory" aria-labelledby="ml-browse">
    <details className="ml-fold">
      <summary id="ml-browse">주제별 도구와 계산기</summary>
      <div className="ml-heading">
        <button data-do="nav" data-id="indicators">전체 지표 <ArrowRight size={17}/></button>
      </div>
      <div className="ml-shortcuts" ref={grid}>
        {directory.map(({icon,title,questions})=>{
          const panel = 'questions-'+icon;
          const expanded = open===icon;
          return <div className="ml-shortcut" key={icon}
            onPointerEnter={e=>{
              if (e.pointerType==='mouse') setOpen(icon);
            }}
            onPointerLeave={e=>{
              const focused = (e.currentTarget.getRootNode() as ShadowRoot).activeElement;
              if (e.pointerType==='mouse' && !e.currentTarget.contains(focused)) setOpen(null);
            }}
            onBlur={e=>{
              if (!e.currentTarget.contains(e.relatedTarget)) setOpen(current=>current===icon ? null : current);
            }}>
            <button className="ml-trigger" aria-expanded={expanded} aria-controls={panel}
              onPointerDown={e=>{
                // 터치 기기마다 포커스 시점이 달라 누르기 전 상태를 기준으로 토글한다.
                closeOnTap.current = e.pointerType !== 'mouse' && expanded;
              }}
              onFocus={()=>setOpen(icon)}
              onClick={e=>{
                const close = e.detail ? closeOnTap.current : expanded;
                setOpen(close ? null : icon);
              }}>
              <span><svg viewBox="0 0 40 40" aria-hidden="true" dangerouslySetInnerHTML={{__html:art[icon]}}/></span>
              <b>{title}<ChevronDown size={14} aria-hidden="true"/></b>
            </button>
            <div id={panel} className="ml-questions" hidden={!expanded}>
              {questions.map(question=><QuestionLink key={question[0]} question={question}/>)}
            </div>
          </div>;
        })}
      </div>
    </details>
  </section>;
}
