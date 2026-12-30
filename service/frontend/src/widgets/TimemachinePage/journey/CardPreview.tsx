'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MEMORY_PATHS, PreviewShelf } from '@/features/news-feed';
import { cardImage, cardKey, series, type MemoryCard } from './memoryCardData';
import { thumbnail } from './pagination';
import type { ArchivePage } from './archive';
import s from './cardPreview.module.css';

const COUNT = 4;

/** 타임머신 첫 화면의 '그 시절 카드 뉴스' 네 장. 누르면 그때 그 시절에서 그 카드를 연다. */
export function CardPreview() {
  const root = useRef<HTMLDivElement>(null);
  const [cards, setCards] = useState<MemoryCard[] | null>(null);
  useEffect(() => {
    if (!root.current) return;
    const controller = new AbortController();
    const load = () => fetch('/api/memory-archive', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Archive unavailable'); return response.json() as Promise<ArchivePage>; })
      .then(({ items }) => setCards(items.slice(0, COUNT)))
      .catch(() => { if (!controller.signal.aborted) setCards(series.slice(0, COUNT).map(group => group.cards[0])); });
    // 첫 화면 아래에 있으므로 가까이 왔을 때 받는다.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void load();
    }, { rootMargin: '400px' });
    observer.observe(root.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, []);
  return <div ref={root} aria-busy={!cards}>
    <PreviewShelf>
      {Array.from({ length: COUNT }, (_, i) => {
        const card = cards?.[i];
        return <li key={i}>{card ? <Link prefetch={false} className={s.card} href={`${MEMORY_PATHS.memories}?card=${encodeURIComponent(cardKey(card))}`}>
          <Image unoptimized width={400} height={500} src={thumbnail(cardImage(card))} alt="" />
          <time dateTime={card.dateISO}>{card.dateISO.replaceAll('-', '. ')}</time>
          <strong>{card.title}</strong>
        </Link> : <span className={s.empty} />}</li>;
      })}
    </PreviewShelf>
  </div>;
}
