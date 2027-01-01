import { MyLensNav } from '../../MyLensNav';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { lensPath, seoHeadline } from '@ailens/domain';
import { indicators, indicatorPath } from '@/shared/constants/publicIndicators';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { fetchLensCards } from '@/shared/lib/api/cmsPostsApi';
import { fetchFeed } from '@/features/living-economy/server/feeds';
import { districts, observations } from '@/features/living-economy/server/observations';
import { publicCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { cardPath } from '@/widgets/TimemachinePage/journey/memoryCardData';
import { fetchHistory } from '@/features/living-economy/server/hubHistory';
import { History } from '../../History';
import s from '../../indicator.module.css';

export const revalidate = 120;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ slug: string }> };

async function resolve({ params }: Props) {
  const { slug } = await params;
  const topic = indicators.find(i => i.slug === slug || (i.slug === 'fuel' && /^fuel-11\d{3}$/.test(slug)));
  if (!topic) notFound();
  const live = await fetchFeed('live');
  const areas = districts(live);
  const area = areas.find(d => slug === 'fuel-' + d.code);
  if (slug !== topic.slug && !area) {
    if (!areas.length) throw new Error('District data unavailable');
    notFound();
  }
  const page = {
    path: indicatorPath(slug), title: area ? area.name + ' 보통휘발유 평균 가격' : topic.title,
    description: (area ? area.name + ' 유가와 전일 가격을 비교합니다. ' : '') + topic.description,
    citations: [topic.url],
  };
  return { topic, page, areas, area, live };
}

export async function generateMetadata(props: Props) {
  return serviceMeta((await resolve(props)).page);
}

export default async function Page(props: Props) {
  const [{ topic, page, areas, area, live }, history] = await Promise.all([
    resolve(props), props.params.then(({ slug }) => fetchHistory(slug)),
  ]);
  const fuel = topic.slug === 'fuel';
  const region = area ?? areas.find(d => d.code === '11680');
  const [data, articles, archive] = await Promise.all([
    fuel && region ? fetchFeed('town', region.code) : live,
    fetchLensCards(),
    publicCards().catch(() => null),
  ]);
  const rows = observations(topic.slug, data);
  const recent = articles.filter(a => topic.match.test(a.headline)).slice(0, 4);
  const past = Array.from(archive?.byKey.values() ?? []).filter(c => topic.match.test(c.title)).slice(0, 3);
  return <>
    <MyLensNav current="#indicators" />
    <article className={s.page} id="main-content">
    <ServiceSchema page={page} parents={[{ path: '/mylens', title: 'MY LENS' }]} />
    <h1>{page.title}</h1>
    <p>{page.description}</p>
    {rows.length === 2 && !fuel && <p><strong>{rows[0].basis} 기준 {topic.title} 값은 {rows[0].value}입니다.</strong> 직전 관측값은 {rows[1].value}입니다.</p>}
    <h2>{fuel && !area ? '강남구 예시와 지역 선택' : '기준일별 수치'}</h2>
    {rows.length ? <table>
      <caption className="sr-only">{page.title} 기준과 수치</caption>
      <thead><tr><th>항목</th><th>기준</th><th>값</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.label}>
        <th scope="row">{r.link ? <a href={r.link}>{r.label} ↗</a> : r.label}</th>
        <td>{r.basis}</td><td>{r.value}</td>
      </tr>)}</tbody>
    </table> : <p>지금은 수치를 확인할 수 없습니다. 아래 발표 기관에서 확인해 주세요.</p>}
    <p>자료 제공　<a href={topic.url}>{topic.source} ↗</a></p>
    {history && <History data={history} title={topic.title} />}
    {fuel && <nav aria-label="서울 자치구별 유가">{areas.map(d =>
      <Link key={d.code} prefetch={false} aria-current={d.code === area?.code ? 'page' : undefined}
        href={indicatorPath('fuel-' + d.code)}>{d.name}</Link>)}</nav>}
    {recent.length > 0 && <section><h2>관련 기사와 영상</h2>
      {recent.map(a => <Link prefetch={false} key={a.id} href={lensPath(a)}>{a.date}　{seoHeadline(a.headline)}</Link>)}
    </section>}
    {past.length > 0 && <section><h2>당시 신문으로 보는 경제</h2>
      {past.map(c => <Link prefetch={false} key={cardPath(c)} href={cardPath(c)}>{c.dateISO}　{c.title}</Link>)}
    </section>}
    <h2>다른 생활경제 지표</h2>
    <Link href={topic.slug === 'earnings' ? '/mylens/trends#earnings' : '/mylens/trends'}>물가·주택가격과 기업 연간 실적 보기 →</Link>
    <nav>{indicators.filter(i => i.slug !== topic.slug).map(i =>
      <Link prefetch={false} key={i.slug} href={indicatorPath(i.slug)}>{i.title}</Link>)}
      <Link href="/mylens/yellowtail">방어 위판가</Link>
    </nav>
    <p>표는 기관별 발표 자료를 토대로 구성합니다. 거래 전 원자료와 적용 조건을 확인해 주세요. <Link href="/contact">정정 문의</Link></p>
  </article></>;
}
