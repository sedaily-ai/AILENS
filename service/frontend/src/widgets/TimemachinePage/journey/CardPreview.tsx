import Image from 'next/image';
import Link from 'next/link';
import { PreviewShelf } from '@/features/news-feed';
import { cardAlt, cardImage, cardPath, type MemoryCard } from './memoryCardData';
import { thumbnail } from './pagination';
import s from './cardPreview.module.css';

export function CardPreview({ cards }: { cards: MemoryCard[] }) {
  return <PreviewShelf>
    {cards.map(card => <li key={cardPath(card)}>
      <Link prefetch={false} className={s.card} href={cardPath(card)}>
        <Image unoptimized width={400} height={500} src={thumbnail(cardImage(card))} alt={cardAlt(card)} />
        <time dateTime={card.dateISO}>{card.dateISO.replaceAll('-', '. ')}</time>
        <strong>{card.title}</strong>
      </Link>
    </li>)}
  </PreviewShelf>;
}
