import Link from 'next/link';
import { indicators, indicatorPath } from '@/shared/constants/publicIndicators';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import { SITE_URL } from '@/shared/constants/site';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { publicCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { cardAlt, cardImage, cardPath, type MemoryCard } from '@/widgets/TimemachinePage/journey/memoryCardData';
import { articleUrl, cardDescription, issueUrl } from '@/widgets/TimemachinePage/journey/publicCards';
import { CardTools } from '@/widgets/TimemachinePage/journey/CardTools';
import { collection, machine, yearPage } from '../collection';
import s from '../cards.module.css';

type Props = { params: Promise<{ key: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }

function pageFor(card: MemoryCard) {
  return {
    path: cardPath(card), title: `${card.title} · ${card.dateISO} 서울경제 카드뉴스`,
    description: cardDescription(card), image: cardImage(card), imageAlt: cardAlt(card),
  };
}

async function findCard({ params }: Props) {
  const { key } = await params;
  const card = (await publicCards()).byKey.get(key);
  if (!card) notFound();
  return card;
}

export async function generateMetadata(props: Props) {
  return serviceMeta(pageFor(await findCard(props)));
}

export default async function Page(props: Props) {
  const card = await findCard(props);
  const page = pageFor(card);
  const year = yearPage(card.dateISO.slice(0, 4));
  const article = card.id ? articleUrl(card.id) : undefined;
  const cards = (await publicCards()).years.get(card.dateISO.slice(0,4))!;
  const position = cards.findIndex(c => cardPath(c) === page.path);
  const neighbors = [cards[position + 1], cards[position - 1]].filter(Boolean);
  return <>
    <ServiceSchema page={page} parents={[machine, collection, year]} type="ItemPage" source={article ?? issueUrl(card)} />
    <article className={s.story}>
      <div>
        <a href={year.path}>← {year.title}</a>
        <h1>{card.title}</h1>
        <p>{page.description}</p>
        <h2>보도 자료와 출처</h2>
        <p>서울경제신문 · <time dateTime={card.dateISO}>{card.dateISO}</time> 보도</p>
        <div className={s.sources}>
          {article && <a href={article}>빅카인즈 기사 원문 ↗</a>}
          <a href={issueUrl(card)}>그날의 신문 1면 →</a>
        </div>
        {indicators.filter(i => i.match.test(card.title)).map(i => <p key={i.slug}>
          <Link prefetch={false} href={indicatorPath(i.slug)}>지금의 {i.title} 확인하기 →</Link>
        </p>)}
        <CardTools card={card} />
      </div>
      <figure>
        <a href={SITE_URL + page.image} aria-label="카드뉴스 원본 이미지 크게 보기">
          <Image unoptimized loading="eager" src={SITE_URL + page.image} alt={page.imageAlt} width={1024} height={1280} />
        </a>
        <figcaption>서울경제신문 AI LENS · 당시 보도를 바탕으로 AI가 그린 삽화입니다. 실제 모습과 다를 수 있습니다.</figcaption>
      </figure>
    </article>
    {neighbors.length > 0 && <section>
      <h2>가까운 날짜의 카드뉴스</h2>
      <ul className={s.list}>{neighbors.map(c =>
        <li key={cardPath(c)}><a href={cardPath(c)}><time dateTime={c.dateISO}>{c.dateISO}</time>{c.title}</a></li>)}</ul>
    </section>}
  </>;
}
