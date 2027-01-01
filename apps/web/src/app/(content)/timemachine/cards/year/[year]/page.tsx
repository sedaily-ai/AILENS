import Image from 'next/image';
import { sources } from '@/features/news-feed/components/memory/data/dialStories';
import { publicIssuePath } from '@/features/news-feed/components/memory/data/memoryRoutes';
import { notFound } from 'next/navigation';
import { publicCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { cardPath } from '@/widgets/TimemachinePage/journey/memoryCardData';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { collection, machine, yearPage } from '../../collection';
import s from '../../cards.module.css';

type Props = { params: Promise<{ year: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }
export async function generateMetadata({ params }: Props) {
  return serviceMeta(yearPage((await params).year));
}

export default async function Page({ params }: Props) {
  const { year } = await params;
  const cards = (await publicCards()).years.get(year);
  if (!cards) notFound();
  const page = yearPage(year);
  const scene = sources.get(Number(year));
  return <>
    <ServiceSchema page={page} parents={[machine, collection]} type="CollectionPage" />
    <a href={collection.path}>← 연도별 카드뉴스</a>
    <h1>{page.title}</h1>
    <p>{page.description}</p>
    {scene && page.image && <figure className={s.era}>
      <Image unoptimized src={page.image} alt={page.imageAlt ?? scene.title} width={1280} height={720} />
      <figcaption>
        <h2>{scene.title}</h2>
        <p>{scene.note}</p>
        <a href={publicIssuePath(scene.date)}>{scene.date} 서울경제 지면 보기 →</a>
        <p>지면을 바탕으로 AI가 그린 시대 풍경입니다.</p>
      </figcaption>
    </figure>}
    {Array.from(new Set(cards.map(c => c.dateISO.slice(5,7)))).map(month =>
      <section key={month}>
        <h2>{Number(month)}월</h2>
        <ul className={s.list}>
          {cards.filter(c => c.dateISO.slice(5,7) === month).map(card =>
            <li key={cardPath(card)}><a href={cardPath(card)}>
              <time dateTime={card.dateISO}>{card.dateISO.slice(5).replace('-', '.')}</time>{card.title}
            </a></li>)}
        </ul>
      </section>)}
  </>;
}
