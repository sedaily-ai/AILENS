import { indicators, indicatorPath } from '@/shared/constants/publicIndicators';
import { fetchFeed } from '@/features/living-economy/server/feeds';
import { observations } from '@/features/living-economy/server/observations';
import Link from 'next/link';
import { LivingDashboard } from '@/widgets/LivingDashboard/LivingDashboard';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';

const page = {
  path: '/mylens', title: 'MY LENS 생활경제 · 대출 금리, 환율, 기름값과 경제 달력',
  description: '서울경제 MY LENS에서 대출 금리, 원·달러 환율, 지역별 기름값과 기업 공시를 확인하세요. 오늘의 브리핑과 경제 달력에서 지표별 출처와 기준일을 함께 살펴볼 수 있습니다.',
  image: '/mylens/images/kkachi-hero.jpg', imageAlt: 'MY LENS 생활경제 브리핑의 까치',
};

const sources = [
  ['대출 금리·환율', '한국은행 경제통계시스템', 'https://ecos.bok.or.kr/', '주택담보대출 평균 금리와 원·달러 매매기준율'],
  ['지역별 기름값', '한국석유공사 오피넷', 'https://www.opinet.co.kr/', '지역별 평균 가격과 주유소 판매 가격'],
  ['기업 실적·공시', '금융감독원 전자공시시스템', 'https://dart.fss.or.kr/', '기업이 제출한 재무제표와 주요 공시'],
];

const briefing = { ...page, citations: sources.map(([, , url]) => url) };
export const metadata = serviceMeta(briefing);
export const revalidate = 120;
export default async function Page() {
  const live = await fetchFeed('live');
  return <>
    <ServiceSchema page={briefing} />
    <LivingDashboard />
    <section aria-labelledby="public-indicators" className="mx-auto w-[min(var(--lens-content-width),90%)] py-6">
      <h2 id="public-indicators" className="mb-2 text-lg font-bold">생활경제 지표와 기준일</h2>
      <ul className="grid gap-x-8 md:grid-cols-2">
        {indicators.map(i => {
          const row = observations(i.slug, live)[0];
          return <li key={i.slug} className="border-b border-[var(--color-border)]">
            <Link prefetch={false} href={indicatorPath(i.slug)} className="block py-3">
              <strong>{i.title} →</strong>
              <span className="block text-sm">{row ? [row.label, row.value, row.basis, i.source].join(' · ') : i.source}</span>
            </Link>
          </li>;
        })}
        <li><Link className="block py-3 font-semibold" href="/mylens/yellowtail">포항수협 방어 위판가 →</Link></li>
      </ul>
    </section>
    <details className="mx-auto w-[min(var(--lens-content-width),100%-2*var(--lens-content-gutter))] border-t border-[var(--color-border)] py-4 text-sm leading-6">
      <summary className="cursor-pointer py-2 font-semibold">생활경제 지표의 출처와 이용 기준</summary>
      <h2 className="mt-4 font-bold">어디에서 가져온 자료인가요?</h2>
      <p>서울경제신문 AI LENS가 공공데이터와 보도를 바탕으로 생활경제 정보를 정리합니다. AI가 요약한 내용은 원자료와 다를 수 있습니다.</p>
      <table className="my-4 w-full text-left [word-break:keep-all]">
        <caption className="sr-only">생활경제 주요 지표와 원자료</caption>
        <thead><tr><th scope="col">지표</th><th scope="col">출처</th><th scope="col">확인 항목</th></tr></thead>
        <tbody>{sources.map(([name, source, href, item]) =>
          <tr key={name} className="border-t border-[var(--color-border)]">
            <th scope="row" className="py-3 pr-3">{name}</th>
            <td className="pr-3"><a className="underline" href={href}>{source}</a></td><td>{item}</td>
          </tr>)}</tbody>
      </table>
      <h2 className="font-bold">기준일은 어떻게 확인하나요?</h2>
      <p>지표를 선택해 자료의 기준일과 발표 기관을 확인하세요. 기관마다 발표 주기가 다르며 평균 금리와 매매기준율은 개인에게 적용되는 거래 조건과 다를 수 있습니다.</p>
      <p className="mt-3"><Link href="/contact" className="underline">오류 제보·정정 문의</Link> 시 지표 이름과 기준일을 알려 주세요.</p>
    </details>
  </>;
}
