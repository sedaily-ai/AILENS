import Image from 'next/image';
import type { MouseEvent } from 'react';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import type { ReadingItem } from './readingQueue';

/** 더보기 — 제목과 썸네일 목록. 누르면 그 글이 아래로 펼쳐진다(새 탭으로 열기는 기사 페이지). */
export function NextPaths({cards,open,articleId,root=false}: {
  cards: ReadingItem[];
  open: (event: MouseEvent<HTMLAnchorElement>, item: ReadingItem) => void;
  articleId: string;
  root?: boolean;
}) {
  if (!cards.length) return null;
  return (
    <section id={root ? 'letter-map' : undefined} className="lens-paths" aria-label="더보기">
      <h2>더보기</h2>
      <ul>
        {cards.map(card => (
          <li key={card.id}>
            <a href={card.href} onClick={event => {
              open(event,card);
              trackEvent('article_recommendation_click', {
                article_id:articleId, to_article_id:card.id, category:card.category, section:'paths',
              });
            }}>
              <span className="path-text">
                <strong>{card.title}</strong>
                <span className="path-meta"><b>{card.label}</b>{card.label !== card.category && ` · ${card.category}`} · {card.date.slice(0,5)}</span>
              </span>
              {card.photo && <span className="path-photo"><Image src={card.photo} alt="" fill sizes="132px"/></span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
