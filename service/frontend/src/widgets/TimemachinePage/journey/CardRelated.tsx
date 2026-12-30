'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { curations } from '@/features/news-feed/components/memory/data/curations';
import { coverStyle } from '@/features/news-feed/components/memory/lib/coverStyle';
import { cardImage, cardKey, type MemoryCard } from './memoryCardData';
import { thumbnail } from './pagination';
import type { CardMatch } from './similar';
import type { SimilarStory, StoryMatch } from './similarStory';
import s from './journey.module.css';

export interface Related { items: MemoryCard[]; match: CardMatch; stories: SimilarStory[]; storyMatch: StoryMatch }

const curationOf = (id: string) => curations.find(item => item.id === id);

/** 카드 설명 아래: 함께 볼 카드와 그 시절 이야기. 서버가 늘 두 개씩 채우고, 얼마나 가까운 내용인지에 따라 제목이 달라진다. 카드가 바뀌면 key로 새로 만든다. */
export function CardRelated({ card, load, onOpen }: {
  card: MemoryCard;
  load: (key: string, signal: AbortSignal) => Promise<Related>;
  onOpen: (card: MemoryCard) => void;
}) {
  const [{ items, match, stories, storyMatch }, setRelated] = useState<Related>({ items: [], match: 'year', stories: [], storyMatch: 'similar' });
  const key = cardKey(card);
  useEffect(() => {
    const controller = new AbortController();
    load(key, controller.signal).then(result => {
      if (!controller.signal.aborted) setRelated(result);
    }).catch(() => { /* 없어도 카드를 읽는 데 지장이 없다. */ });
    return () => controller.abort();
  }, [key, load]);
  if (!items.length && !stories.length) return null;
  return <div className={s.related}>
    {items.length > 0 && <section>
      <h3>{match === 'year' ? `${card.dateISO.slice(0, 4)}년의 비슷한 카드` : match === 'similar' ? '비슷한 카드' : '함께 볼 카드'}</h3>
      <ul>{items.map(item => <li key={cardKey(item)}>
        <button type="button" onClick={() => onOpen(item)}>
          <Image unoptimized src={thumbnail(cardImage(item))} alt="" width={72} height={90} />
          <span><strong>{item.title}</strong><small>{item.dateISO.replaceAll('-', '.')}</small></span>
        </button>
      </li>)}</ul>
    </section>}
    {stories.length > 0 && <section>
      <h3>{storyMatch === 'similar' ? '비슷한 그 시절 이야기' : '함께 볼 그 시절 이야기'}</h3>
      <ul>{stories.map(story => {
        const curation = curationOf(story.topic);
        return <li key={story.href}><Link href={story.href}>
          <i aria-hidden="true" style={curation && coverStyle(curation)} />
          <span><strong>{story.title}</strong><em>{story.topicTitle} · {story.year}년</em></span>
        </Link></li>;
      })}</ul>
    </section>}
  </div>;
}
