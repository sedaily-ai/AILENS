import s from './indicator.module.css';

type HistoryData = {
  points: { month: string; value: number }[];
  unit: string;
  stat?: string;
  sourceUrl?: string;
  basis?: string;
};

export function History({ data, title }: { data: HistoryData; title: string }) {
  const { points, unit, stat, sourceUrl, basis } = data;
  const values = points.map(p => p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const format = (value: number) => value.toLocaleString('ko-KR', { maximumFractionDigits: sourceUrl ? 2 : 4 }) + unit;
  const y = (value: number) => min === max ? 50 : 90 - (value - min) * 80 / (max - min);
  const coords = values.map((value, i) => [10 + i * 30, y(value)]);
  return <section className={s.history}>
    <h2>{title} 과거 12개월 추이</h2>
    <p>{points[0].month} ~ {points[11].month} · {basis ?? (unit === '원' ? '월말 환율' : '월별 금리')}</p>
    {!sourceUrl && <p>서울경제 데이터허브에 수록된 기간으로, 최신 발표와 차이가 있을 수 있습니다.</p>}
    <figure>
      <figcaption>기간 최저 <strong>{format(min)}</strong>　최고 <strong>{format(max)}</strong></figcaption>
      <svg viewBox="0 0 350 100" aria-hidden="true">
        <path d="M10 10H340 M10 50H340 M10 90H340" stroke="currentColor" opacity=".18" strokeDasharray="3 3" />
        <polyline points={coords.map(p => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" />
        {coords.map(([x, y], i) => <circle key={x} cx={x} cy={y} r="3" fill="currentColor">
          <title>{points[i].month + ' · ' + format(values[i])}</title>
        </circle>)}
      </svg>
      <div className={s.ends}>{[points[0], points[11]].map(p =>
        <span key={p.month}>{p.month}<br /><strong>{format(p.value)}</strong></span>)}</div>
    </figure>
    <details>
      <summary>월별 수치와 출처 보기</summary>
      <table><caption className="sr-only">{title} 과거 월별 수치</caption>
        <thead><tr><th scope="col">기준월</th><th scope="col">{title}</th></tr></thead>
        <tbody>{points.map(p => <tr key={p.month}><th scope="row">{p.month}</th><td>{format(p.value)}</td></tr>)}</tbody>
      </table>
      {sourceUrl ? <a href={sourceUrl}>국가통계포털 KOSIS 원표 ↗</a>
        : <a href="https://ecos.bok.or.kr/">한국은행 ECOS · 통계표 {stat} ↗</a>}
    </details>
  </section>;
}
