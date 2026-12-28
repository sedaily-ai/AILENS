'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { LIVING_CARDS, LIVING_FEED, reading, type LivingCard } from '../../lib/livingCards';
import styles from './LivingSlot.module.css';

function Starter({ card, feed }: { card: LivingCard; feed: unknown }) {
  const data = reading(feed, card.key);
  return (
    <article className={styles.card}>
      <div className={styles.heading}>
        <div>
          <b>{card.category}</b>
          <h3>{card.title}</h3>
        </div>
        {card.image && <Image unoptimized src={card.image} width={62} height={62} alt="" />}
      </div>
      <div className={styles.number}>
        {data?.value != null ? (
          <><strong>{data.value}<span>{card.unit}</span></strong> {card.basis}</>
        ) : (
          <b>{feed === undefined ? '불러오는 중' : data?.through ? '미관측' : '자료 준비 중'}</b>
        )}
      </div>
      <p>{data?.context ?? '비교 자료 준비 중'}</p>
      <small>
        {card.source}{data?.observed && ' · ' + data.observed + (data.through ? ' 관측' : ' 기준')}
        <br />{card.note}{data?.through && ' · ' + data.through + '까지 조회'}
      </small>
      <a href={card.href}>{card.action}<span aria-hidden>→</span></a>
    </article>
  );
}

export function useLivingFeed() {
  const [feed, setFeed] = useState<unknown>();
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(() => controller.abort(), 5000);
    fetch(LIVING_FEED, { signal:controller.signal, credentials:'omit', referrerPolicy:'no-referrer' })
      .then(response => response.ok ? response.json() : null)
      .then(value => { if (active) setFeed(value); })
      .catch(() => { if (active) setFeed(null); })
      .finally(() => window.clearTimeout(timer));
    return () => { active=false; window.clearTimeout(timer); controller.abort(); };
  }, []);
  return feed;
}

export function LivingSlot({ feed }: { feed: unknown }) {
  return (
    <section id="living" className={styles.slot} aria-labelledby="living-title">
      <div className={styles.head}><h2 id="living-title">오늘의 생활경제</h2><span>MY LENS</span></div>
      <div className={styles.rail}>
        {LIVING_CARDS.map(card => <Starter key={card.key} card={card} feed={feed} />)}
      </div>
    </section>
  );
}
