import { useState } from 'react';
import { day } from './travel/trip';
import { compareExchange, type ExchangeInput } from './exchangeHistory';

const won=(v:number)=>v.toLocaleString('ko-KR')+'원';

export function ExchangeTrend({label,...input}:ExchangeInput & {label:string}) {
  const {quote,amount,fee,currency}=input;
  const unit=currency==='USD'?'달러':'엔';
  const basis=currency==='USD'?'1달러':'100엔';
  const [days,setDays]=useState(30);
  const ranges=[7,30,90].map(n=>({n,result:compareExchange(input,n)}));
  const range=ranges.find(r=>r.n===days && r.result) ?? ranges.find(r=>r.result);
  if (!range?.result) return null;
  const {points,low,high,total,delta}=range.result;
  const start=points[0].date;
  const span=day(quote.date)-day(start);
  const line=points.map(({date,value})=>{
    const x=300*(day(date)-day(start))/span;
    const y=high===low?40:74-68*(value-low)/(high-low);
    return x.toFixed(2)+','+y.toFixed(2);
  }).join(' ');
  return <section className="ml-fx-trend">
    <div><h2>{basis} 환율 추이</h2>
      <div role="group" aria-label="환율 비교 기간">
        {ranges.map(({n,result})=><button key={n} disabled={!result} aria-pressed={range.n===n}
          onClick={()=>setDays(n)}>{n}일</button>)}
      </div>
    </div>
    <figure>
      <svg viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 6H300 M0 40H300 M0 74H300" stroke="var(--line)" strokeDasharray="3 3"/>
        <polyline points={line} stroke="currentColor" strokeLinejoin="round" strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke"/>
      </svg>
      <figcaption><span>{start} · {won(points[0].value)}</span><span>{quote.date} · {won(quote.now)}</span></figcaption>
    </figure>
    <div aria-live="polite"><p>{label} · {amount.toLocaleString('ko-KR')}{unit} 환전 시 {won(total)}<br/>
      <b>{start}{delta===0?'과 ':'보다 '}{delta===0?'비용이 같아요':won(Math.abs(delta))+(delta>0?' 더 들어요':' 덜 들어요')}</b></p></div>
    <small>한국은행 ECOS · 관측 {points.length}회 · {fee?'추가 수수료 '+fee+'% 반영':'수수료 제외'}</small>
    <details><summary>최저 {won(low)} · 최고 {won(high)} · 일별 내역</summary>
      <div><table aria-label={basis+'당 원화 매매기준율'}><thead><tr><th>관측일</th><th>{basis}당 원화</th></tr></thead>
      <tbody>{points.slice().reverse().map(p=><tr key={p.date}><td>{p.date}</td><td>{won(p.value)}</td></tr>)}</tbody></table></div>
    </details>
  </section>;
}
