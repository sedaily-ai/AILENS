import { MyLensNav } from '../MyLensNav';
import Link from 'next/link';
import { fetchTrends, monthly } from '@/features/living-economy/server/hubTrends';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { History } from '../History';
import s from '../indicator.module.css';

const page = {
  path: '/mylens/trends',
  title: '경제 흐름 · 생활물가와 주택가격, 기업 영업이익',
  description: '서울경제 데이터허브의 소비자물가와 생활물가 전월비, 주택 매매·전세가격지수, 주요 기업의 연간 영업이익을 기간별로 비교합니다.',
  citations: [...new Set(monthly.map(item => item.url)), 'https://opendart.fss.or.kr/'],
};
export const metadata = serviceMeta(page);
export const revalidate = 300;

export default async function TrendsPage() {
  const { charts, earnings, years } = await fetchTrends();
  return <>
    <MyLensNav current="/trends" />
    <article className={s.page} id="main-content">
      <ServiceSchema page={page} parents={[{ path: '/mylens', title: 'MY LENS' }]} />
      <h1>경제 흐름</h1>
      <p>서울경제 데이터허브에 수록된 과거 통계입니다. 지표마다 마지막 수록 시점이 다르며 최신 발표와 차이가 있을 수 있습니다.</p>
      <nav aria-label="경제 흐름 바로가기">
        <a href="#prices">물가</a><a href="#housing">주택가격</a><a href="#earnings">기업 실적</a>
        <Link href="/mylens/indicators/usd-krw">환율</Link>
        <Link href="/mylens/indicators/base-rate">기준금리</Link>
        <Link href="/mylens/indicators/mortgage">주택담보대출 금리</Link>
      </nav>
      {['prices', 'housing'].map(group => <div key={group} id={group} className={s.charts}>
        {charts.filter(chart => (chart.unit === '%') === (group === 'prices')).map(chart => {
          const price = chart.unit === '%';
          return <History key={chart.id} title={chart.title} data={{
            points: chart.points, sourceUrl: chart.url, unit: price ? '%' : '',
            basis: price ? '전월 대비 등락률' : '종합 · 2026년 6월 = 100',
          }} />;
        })}
      </div>)}
      {charts.length < monthly.length && <p role="status">표시하지 못한 월별 자료가 있습니다. <a href="https://kosis.kr/">KOSIS에서 확인하기 ↗</a></p>}
      <h2 id="earnings">기업별 연간 영업이익</h2>
      {years.length > 0 ? <>
        <p>연결 재무제표 기준입니다. 음수는 영업손실이며 ‘—’는 수록된 값이 없는 경우입니다.</p>
        <div className={s.scroll} role="region" aria-label="기업별 연간 영업이익 표" tabIndex={0}>
          <table>
            <caption>서울경제 데이터허브 수록 연도 · 단위 억 원</caption>
            <thead><tr><th scope="col">기업명</th>{years.map(year => <th key={year} scope="col">{year}년</th>)}</tr></thead>
            <tbody>{earnings.map(({ name, profits }) => <tr key={name}>
              <th scope="row">{name}</th>
              {years.map(year => <td key={year}>{profits.get(year)?.toLocaleString('ko-KR') ?? '—'}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </> : <p role="status">지금은 연간 실적을 확인할 수 없습니다.</p>}
      <p><a href="https://opendart.fss.or.kr/">금융감독원 OpenDART ↗</a></p>
      <p><Link href="/mylens/indicators/earnings">최근 분기 영업이익과 공시 원문 보기 →</Link></p>
      <p><Link href="/contact">자료 오류 제보</Link></p>
    </article>
  </>;
}
