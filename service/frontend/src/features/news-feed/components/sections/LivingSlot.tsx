'use client';

import { useEffect, useState } from 'react';
import { LIVING_CARDS, LIVING_FEED, reading, type LivingCard } from '../../lib/livingCards';
import styles from './LivingSlot.module.css';

function Starter({ card, feed }: { card: LivingCard; feed: unknown }) {
  const data = reading(feed, card.key);
  return (
    <article className={styles.card}>
      <div className={styles.meta}>
        <b>{card.category}</b>
        <span>{card.source}{data?.observed && ' · ' + data.observed + (data.through ? ' 관측' : ' 기준')}</span>
      </div>
      <h3>{card.title}</h3>
      <div className={styles.number}>
        {data?.value != null ? <>{data.value}<span>{card.unit}</span></> :
          <span>{feed === undefined ? '불러오는 중' : data?.through ? '미관측' : '자료 준비 중'}</span>}
      </div>
      <div className={styles.context}>
        {data?.context ?? '비교 자료 준비 중'}
        {data?.position != null && <div className={styles.scale} role="meter" aria-label="최저와 최고 사이 위치"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.position}><i style={{left:data.position+'%'}} /></div>}
      </div>
      <small>{card.note}{data?.through && ' · '+data.through+'까지 조회'}</small>
      <a href={card.href}>{card.action}<span aria-hidden>→</span></a>
    </article>
  );
}

export function LivingSlot() {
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
  return (
    <section className={styles.slot} aria-labelledby="living-title">
      <div className={styles.head}><h2 id="living-title">오늘의 생활경제</h2><span>MY LENS</span></div>
      <div className={styles.rail}>
        {LIVING_CARDS.map(card => <Starter key={card.key} card={card} feed={feed} />)}
      </div>
    </section>
  );
}
