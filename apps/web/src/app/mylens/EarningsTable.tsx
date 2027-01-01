import { byQuarter } from './earnings';
import type { Summary } from './reports';

export function EarningsTable({reports,add}:{reports:Summary[];add:()=>void}){
  const groups=byQuarter(reports);
  if(!groups.length) return null;
  return <section className="ml-earnings">
    <div className="ml-heading">
      <h3>담은 기업 실적</h3>
      <button onClick={add}>＋ 비교할 기업 담기</button>
    </div>
    {groups.map(({period,companies})=><table key={period}>
      <caption>{period} · 연결 기준 · 금액 아래는 전년 동기 대비 증감률</caption>
      <thead><tr><th scope="col">기업</th><th scope="col">매출</th><th scope="col">영업이익</th><th scope="col">영업이익률</th></tr></thead>
      <tbody>{companies.map(s=><tr key={s.code}>
        <th scope="row">{s.company}{s.link && <small><a href={s.link} target="_blank" rel="noopener noreferrer">공시 원문 ↗</a></small>}{s.derived && <small>연간에서 3분기 누적 차감</small>}</th>
        <td>{s.revenue}<small>{s.revenueChange}</small></td>
        <td>{s.profit}<small>{s.profitChange}</small></td>
        <td>{s.margin}</td>
      </tr>)}</tbody>
    </table>)}
    <small>금융감독원 DART · 영업이익률은 영업이익을 매출로 나눈 비율입니다.</small>
  </section>;
}
