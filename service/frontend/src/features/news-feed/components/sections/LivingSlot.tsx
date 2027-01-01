'use client';

import Link from 'next/link';
import { LIVING_HOME } from '@/shared/constants/living';
import { useEffect, useState } from 'react';
import { LIVING_CARDS, LIVING_FEED, reading, chartPoints, profitOf, basketOf, type Basket, type LivingCard, type Point } from '../../lib/livingCards';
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
      <Link href={card.href}>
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
          <small>{card.scope}<br/>{card.source}{data?.observed && ' · '+shortDate(data.observed)+(data.through?' 관측':' 기준')}
            {data?.through && ' · '+shortDate(data.through)+'까지 조회'}</small>
          <span className={styles.link}>{card.action} →</span>
        </div>
      </Link>
    </article>
  );
}

const eok = (won:number) => Math.round(won / 1e8).toLocaleString('ko-KR')+'억';

const won = (n:number) => n.toLocaleString('ko-KR');

function BasketPrice({ data }: { data: Basket }) {
  const bars = [{ label:'1년 전', price:data.before }, { label:shortDate(data.date), price:data.price }];
  const high = Math.max(data.before, data.price);
  return (
    <article>
      <Link href={`${LIVING_HOME}?brief=basket`}>
        <h3 className={styles.row}><b>오늘의 장바구니</b><span>1년 새 가장 크게 바뀐 품목</span></h3>
        <div className={styles.strip}>
          <div>
            <b className={styles.subject}>{data.name} {data.unit}</b>
            <strong>{won(data.price)}<em>원</em></strong>
            <p>1년 전보다 {Math.abs(data.change)}% {data.change < 0 ? '내렸어요' : '올랐어요'}</p>
          </div>
          <figure>
            <div className={styles.pair} role="img" aria-label={bars.map(b => b.label+' '+won(b.price)+'원').join(', ')}>
              {bars.map((b,i) => (
                <span key={b.label}><small>{won(b.price)}</small><i style={{ height:`${68 * b.price / high}%`, opacity:i ? 1 : .55 }}/></span>
              ))}
            </div>
            <figcaption>{bars.map(b => <span key={b.label}>{b.label}</span>)}</figcaption>
          </figure>
        </div>
        <div className={styles.bottom}>
          <small>서울 소매가 · 매장마다 달라요<br/>KAMIS · {shortDate(data.date)} 조사</small>
          <span className={styles.link}>다른 품목 보기 →</span>
        </div>
      </Link>
    </article>
  );
}

function TodayNumber({ feed }: { feed: unknown }) {
  const basket = basketOf(feed);
  const data = profitOf(feed);
  if (!data && basket) return <BasketPrice data={basket}/>;
  const years = data ? [data.year - 1, data.year] : [];
  const amounts = data?.amounts;
  return (
    <article>
      <Link href={`${LIVING_HOME}?brief=stock`}>
        <h3 className={styles.row}><b>최근 실적</b></h3>
        <div className={styles.strip}>
          <div>
            {data && <b className={styles.subject}>{data.company} 영업이익</b>}
            {data ? <strong>{data.change < 0 ? '−' : '+'}{Math.abs(data.change)}<em>%</em></strong>
              : <b>{feed === undefined ? '불러오는 중' : '자료 미확인'}</b>}
            {data && <p>전년 같은 분기와 비교</p>}
          </div>
          {amounts && (
            <figure>
              <div className={styles.pair} role="img" aria-label={years.map((y,i) => y+'년 '+data.quarter+'분기 약 '+eok(amounts[i])+'원').join(', ')}>
                {amounts.map((won,i) => (
                  <span key={years[i]}><small>{eok(won)}</small><i style={{ height:`${68 * won / Math.max(...amounts)}%`, opacity:i ? 1 : .55 }}/></span>
                ))}
              </div>
              <figcaption>{years.map(y => <span key={y}>{y}년 {data.quarter}분기</span>)}</figcaption>
            </figure>
          )}
        </div>
        <div className={styles.bottom}>
          <small>연결 기준{data?.filed && ' · '+shortDate(data.filed)+' 공시'}<br/>OpenDART{data && ' · '+data.year+'년 '+data.quarter+'분기'}</small>
          <span className={styles.link}>브리핑 자세히 보기 →</span>
        </div>
      </Link>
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
          <Link className={styles.link} href={LIVING_HOME} aria-label="까치의 생활경제 MY LENS 전체보기">전체보기 →</Link>
        </div>
      </div>
      <div id="living-source" className={styles.notes} hidden={!showSource}>
        {LIVING_CARDS.map(card => {
          const data = reading(feed,card.key);
          return <p key={card.key}>{card.title} · {card.source}{data?.observed && " · "+data.observed+(data.through?" 관측":" 기준")}{data?.through && " · "+data.through+"까지 조회"} · {card.note}</p>;
        })}
        <p>최근 실적 · OpenDART 단일회사 주요계정 · 연결 기준 영업이익(정기보고서) · 최근 7일 안에 공시한 회사만 · 전년 금액은 증감률로 계산한 어림값</p>
        <p>오늘의 장바구니 · KAMIS 농수산물 소매가격(서울, 일별) · 최근 7일 안에 새 실적이 없을 때 · 조사 품목 중 1년 전보다 값이 가장 크게 바뀐 하나</p>
      </div>
      <div className={styles.rail}>
        {LIVING_CARDS.map(card => <Starter key={card.key} card={card} feed={feed} />)}
        <TodayNumber feed={profitOf(refreshed) || basketOf(refreshed) ? refreshed : initial ?? refreshed} />
      </div>
    </section>
  );
}
