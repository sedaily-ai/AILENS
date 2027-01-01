import Link from 'next/link';
import { ArrowUpRight, ChevronRight, BookOpen, Plane, ChartLine, Fish } from 'lucide-react';
import { indicators, indicatorPath } from '@/shared/constants/publicIndicators';
import type { Observation } from '@/features/living-economy/server/observations';
import type { Edition } from './reports';
import s from './summary.module.css';

const sources = [
  ['금리·환율', '한국은행 경제통계시스템', 'https://ecos.bok.or.kr/', '주담대 평균 금리, 기준금리, 원·달러와 원·엔 환율'],
  ['지역별 기름값', '한국석유공사 오피넷', 'https://www.opinet.co.kr/', '지역별 평균 가격과 주유소 판매 가격'],
  ['기업 실적·공시', '금융감독원 전자공시시스템', 'https://dart.fss.or.kr/', '기업이 제출한 재무제표와 주요 공시'],
];

const reports = [
  {title:'경제 흐름', note:'물가 · 집값 · 기업 실적', href:'/mylens/trends', Icon:ChartLine},
  {title:'일본 여행 리포트', note:'엔화 환전 · 하루 예산', href:'/mylens/travel', Icon:Plane},
  {title:'포항수협 방어 위판가', note:'연도별 가격 · 제철 흐름', href:'/mylens/yellowtail', Icon:Fish},
];

// 억원 미만을 반올림하면 근삿값임을 표시하고 원 단위 금액도 출처에 남긴다.
function profit(value:string) {
  const won = Number(value.replaceAll(',','').replace(/원$/,''));
  if (!Number.isSafeInteger(won) || Math.abs(won) < 100_000_000) return value;
  const units = Math.round(Math.abs(won) / 100_000_000);
  const trillion = Math.floor(units / 10000);
  const rest = units % 10000;
  return (won % 100_000_000 ? '약 ' : '') + (won<0?'−':'') + [trillion && trillion.toLocaleString('ko-KR')+'조',rest && rest.toLocaleString('ko-KR')+'억'].filter(Boolean).join(' ') + '원';
}

function metric(slug:string,title:string,row?:Observation) {
  if(!row) return {title, value:slug==='fuel'?'자치구별 조회':'자료 확인 전', basis:''};
  if(slug==='earnings') return {title:row.label+' 영업이익',value:profit(row.value),basis:row.basis};
  if(slug==='fuel') return {title:row.label,value:row.value,basis:row.basis};
  return {title,value:row.value,basis:row.basis+' 기준'};
}

export function IndicatorSummary({points,yen}:Pick<Edition,'points'|'yen'>) {
  const earnings = points.earnings?.[0];
  const items = indicators.map(({slug,title,source})=>{
    const row = points[slug]?.[0];
    return {...metric(slug,title,row),source,href:indicatorPath(slug),exact:row ? row.value : undefined};
  });
  items.splice(3,0,{
    title:'원·엔 환율', source:'한국은행 ECOS', href:'/mylens/travel', exact:undefined,
    value:yen ? yen.now.toLocaleString('ko-KR')+'원/100엔' : '자료 확인 전',
    basis:yen ? yen.date+' 기준' : '',
  });
  return <section className={s.summary} aria-labelledby="public-indicators">
    <div className={s.heading}>
      <h2 id="public-indicators">주요 경제 지표</h2>
      <span>지표별 기준일 · 출처</span>
    </div>
    <ul className={s.grid}>
      {items.map(({title,value,basis,source,href,exact})=>
        <li key={href}>
          <Link href={href} prefetch={false}>
            <span>{title}<ChevronRight size={16}/></span>
            <strong className={basis ? undefined : s.missing} title={exact}>{value}</strong>
            <small>{basis && <>{basis} · </>}{source}</small>
          </Link>
        </li>)}
    </ul>
    <nav className={s.reports} aria-label="주제별 데이터 리포트">
      {reports.map(({title,note,href,Icon})=>
        <Link key={href} href={href} prefetch={false}>
          <Icon size={22}/><span>{title}<small>{note}</small></span><ChevronRight size={16}/>
        </Link>)}
    </nav>
    <details className={s.sources}>
      <summary><BookOpen size={16}/>지표 출처와 이용 기준<ChevronRight size={16}/></summary>
      <p>서울경제신문 AI LENS가 공공데이터와 보도를 바탕으로 정리합니다. 지표마다 발표 주기가 다르므로 기준일과 공시일을 확인하세요. 평균 금리와 매매기준율은 개인에게 적용되는 거래 조건과 다를 수 있습니다.</p>
      {earnings && <p>{earnings.label} 영업이익 · {earnings.value} · {earnings.basis}</p>}
      <ul>{sources.map(([name,source,href,item])=>
        <li key={name}><a href={href}>{source} <ArrowUpRight size={14}/></a><span>{item}</span></li>)}</ul>
      <Link href="/contact">오류 제보·정정 문의 <ChevronRight size={14}/></Link>
    </details>
  </section>;
}
