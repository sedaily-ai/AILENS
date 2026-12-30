'use client';

import { LIVING_HOME } from '@/shared/constants/living';
import { useEffect, useState } from 'react';
import { LIVING_CARDS, LIVING_FEED, reading, chartPoints, type LivingCard, type Point } from '../../lib/livingCards';
import styles from './LivingSlot.module.css';

function Trend({ points, card }: { points: Point[]; card: LivingCard }) {
  if (!points.length) return null;
  const values = points.flatMap(p => p.value === null ? [] : [p.value]);
  const low = Math.min(...values), high = Math.max(...values);
  const start = Date.parse(points[0].date);
  const end = Date.parse(points[points.length - 1].date);
  const y = (value:number) => high === low ? 27 : 5 + 43 * (high - value) / (high - low);
  const line = card.chart === 'line';
  // 폭은 칸에 맞춰 늘어나므로 가로를 0~100으로 그리고, 선 굵기·끝점·막대는 화면 픽셀로 고정해 찌그러지지 않게 한다.
  const path = line ? points.map((p,i) => (i ? 'L' : 'M') +
    (100 * (Date.parse(p.date) - start) / (end - start)).toFixed(2) + ' ' + y(Number(p.value)).toFixed(1)).join('') : '';
  const latest = points.filter(p => p.value !== null).at(-1);
  const label = card.title+' '+card.basis+' '+points[0].date+' ~ '+points.at(-1)?.date+' 최저 '+low+card.unit+' 최고 '+high+card.unit;
  return (
    <figure>
      {line ? (
        <div className={styles.line} role="img" aria-label={label}>
          <svg viewBox="0 0 100 54" preserveAspectRatio="none" aria-hidden>
            <path d={path+'L100 53H0Z'} fill="currentColor" opacity=".09"/>
            <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
          </svg>
          <span className={styles.dot} style={{ top: `${100 * y(values[values.length-1]) / 54}%` }}/>
        </div>
      ) : (
        <div className={styles.bars} role="img" aria-label={label}>
          {points.map(p => p.value === null
            ? <span key={p.date} className={styles.none} title={`${p.date} 미관측`}/>
            : <span key={p.date} style={{ height: `${89 * p.value / high}%`, opacity: p === latest ? 1 : .55 }} title={`${p.date} ${p.value.toLocaleString('ko-KR')}${card.unit}`}/>)}
        </div>
      )}
      <figcaption>{line ? '최근 1년 · '+points.length+'일 관측' : '최근 '+points.length+'일 · 점은 미관측'}</figcaption>
    </figure>
  );
}

const shortDate = (date:string) => date.slice(5).replace('-','.');

function Starter({ card, feed }: { card: LivingCard; feed: unknown }) {
  const data = reading(feed, card.key);
  return (
    <article>
      <a href={card.href}>
        <h3 className={styles.row}><b>{card.title}</b><span>{card.basis}</span></h3>
        <div className={styles.strip}>
          <div>
            {data?.value != null ? <strong>{data.value}<em>{card.unit}</em></strong>
              : (feed === undefined || data?.through) && <b>{feed === undefined ? '불러오는 중' : '미관측'}</b>}
            {data?.context && <p>{data.context}</p>}
          </div>
          <Trend points={chartPoints(data,card.chart)} card={card}/>
        </div>
        <div className={styles.bottom}>
          <small>{card.source}{data?.observed && ' · '+shortDate(data.observed)+(data.through?' 관측':' 기준')}
            {data?.through && ' · '+shortDate(data.through)+'까지 조회'}</small>
          <span className={styles.link}>{card.action} →</span>
        </div>
      </a>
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

export function LivingSlot({ feed: initial }: { feed: unknown }) {
  const refreshed = useLivingFeed();
  const [showSource, setShowSource] = useState(false);
  const feed = refreshed == null ? initial ?? refreshed : Object.fromEntries(LIVING_CARDS.map(({ key }) => {
    const before = reading(initial, key);
    const after = reading(refreshed, key);
    // 서로 다른 캐시가 교체되는 동안 이전 날짜로 되돌아가지 않는다.
    const keep = before && (!after || (before.through ?? before.observed ?? '') > (after.through ?? after.observed ?? ''));
    return [key, keep ? before : after];
  }));
  return (
    <section id="living" className={styles.slot} aria-labelledby="living-title">
      <div className={styles.head}>
        <h2 id="living-title">까치의 생활경제</h2>
        <div className={styles.tools}>
          <button type="button" className={styles.source} aria-expanded={showSource} aria-controls="living-source" onClick={() => setShowSource(open => !open)}>자료 기준과 출처 <span aria-hidden>{showSource ? '－' : '＋'}</span></button>
          <a className={styles.link} href={LIVING_HOME}>MY LENS 전체 보기 →</a>
        </div>
      </div>
      <div id="living-source" className={styles.notes} hidden={!showSource}>
        {LIVING_CARDS.map(card => {
          const data = reading(feed,card.key);
          return <p key={card.key}>{card.title} · {card.source}{data?.observed && " · "+data.observed+(data.through?" 관측":" 기준")}{data?.through && " · "+data.through+"까지 조회"} · {card.note}</p>;
        })}
      </div>
      <div className={styles.rail}>
        {LIVING_CARDS.map(card => <Starter key={card.key} card={card} feed={feed} />)}
      </div>
    </section>
  );
}
