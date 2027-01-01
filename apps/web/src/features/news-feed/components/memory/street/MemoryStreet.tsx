'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MEMORY_PATHS } from '../data/memoryRoutes';
import { loadDayArticles, type ArticlesState, type MemoryArticle } from '../lib/dayArticles';
import { useDraft } from '../lib/memoryStore';
import { STREET_COPY, STREET_DATE, STREET_SPOTS, STREET_TOTAL, type StreetSpotId } from './streetModel';
import { stampSpot, useStreetStamps } from './streetStore';
import styles from './memoryStreet.module.css';

// 3D 장면은 브라우저에서만 그린다(three.js 는 서버 렌더가 필요 없고 번들이 커서 이 화면에서만 불러온다).
const StreetScene = dynamic(() => import('./StreetScene').then(module => module.StreetScene), {
  ssr: false,
  loading: () => <div className={styles.sceneLoading} role="status">2009년 11월 28일의 거리를 불러오는 중이에요…</div>,
});

const koDate = (iso: string) => iso.replaceAll('-', '.');
const SPOT_IDS = STREET_SPOTS.map(spot => spot.id);

/** 그날의 거리 — 2009.11.28 명동 거리를 걸어 다니며 핀 3곳에서 현장 스탬프를 모은다. 다 모으면 내 1면·영수증에 뱃지가 찍힌다. */
export function MemoryStreet() {
  const draft = useDraft();
  const stamps = useStreetStamps(STREET_DATE);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [articles, setArticles] = useState<ArticlesState>({ status: 'loading' });
  const [justStamped, setJustStamped] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadDayArticles(STREET_DATE).then(state => { if (!cancelled) setArticles(state); });
    return () => { cancelled = true; };
  }, []);

  const router = useRouter();
  const leave = draft ? MEMORY_PATHS.result : MEMORY_PATHS.maker;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') router.push(leave); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, leave]);

  const active = SPOT_IDS.find(id => id === activeId) as StreetSpotId | undefined;
  const done = stamps.filter(id => SPOT_IDS.includes(id as StreetSpotId)).length;
  const complete = done >= STREET_TOTAL;
  const list: MemoryArticle[] = articles.status === 'ok' ? articles.articles : [];
  const article: MemoryArticle | null = active === 'line' ? list.find(item => /아이폰|스마트폰|애플/.test(item.title)) ?? null : active === 'kiosk' ? list[0] ?? null : null;
  const copy = active ? STREET_COPY[active] : null;

  function stamp() {
    if (!active) return;
    stampSpot(STREET_DATE, active);
    setJustStamped(active);
    window.setTimeout(() => setJustStamped(current => (current === active ? null : current)), 1400);
  }

  return <div className={styles.page}>
    <header className={styles.bar}>
      <Link className={styles.back} href={leave}>← 거리에서 나가기</Link>
      <h1 className={styles.title}>{koDate(STREET_DATE)} 그날의 거리</h1>
      <p className={styles.count} aria-label={`현장 스탬프 ${done}개, 전체 ${STREET_TOTAL}개`}>현장 스탬프 <b>{done}</b> / {STREET_TOTAL}</p>
    </header>

    <div className={styles.stageWrap}>
      <StreetScene spots={STREET_SPOTS} collected={stamps} activeId={activeId} onSelectSpot={id => setActiveId(id === 'iphone' ? 'line' : id === 'newsstand' ? 'kiosk' : id)}
        onLeaveSpot={() => setActiveId(null)} />
      <p className={styles.help}>방향키·WASD로 걷고 드래그로 둘러보세요 · 모바일은 왼쪽을 밀어 걷고 오른쪽을 밀어 돌아보세요</p>
    </div>

    <section className={styles.card} aria-live="polite" aria-label="장소 카드">
      {copy && active ? <>
        <div className={styles.thumb} aria-hidden="true"><span>{copy.icon}</span><i /></div>
        <div className={styles.body}>
          <h2 className={styles.place}>{copy.place}</h2>
          <p className={styles.chip}>{koDate(STREET_DATE)} · {copy.kicker}</p>
          <p className={styles.headline}>{article?.title ?? copy.fallbackTitle}</p>
          <p className={styles.text}>{article?.summary ?? copy.fallbackBody}</p>
          <p className={styles.keys}><span>키워드</span>{copy.keywords.map(word => <em key={word}>{word}</em>)}</p>
        </div>
        <div className={styles.stampCol}>
          {stamps.includes(active)
            ? <div className={styles.stamped} data-pop={justStamped === active || undefined}><b>현장 스탬프</b><span>찍음 ✓</span></div>
            : <button type="button" className={styles.stampBtn} onClick={stamp}><span>현장 스탬프</span><span>찍기</span></button>}
          <p className={styles.stampNote}>이 장소의 기억을<br />내 1면에 남겨보세요.</p>
        </div>
      </> : <div className={styles.idle}>
        <p><b>거리를 걸어 보세요.</b> 핀이 있는 곳으로 다가가면 그날의 기사와 추억 카드가 열려요.</p>
      </div>}
    </section>

    {complete
      ? <div className={styles.done} role="status">
        <p><b>현장 탐험 스탬프 {STREET_TOTAL}/{STREET_TOTAL}</b> — 오늘의 거리가 내 1면에 완성됐어요.</p>
        <Link href={draft && draft.date === STREET_DATE ? MEMORY_PATHS.result : MEMORY_PATHS.maker + '#printer'}>{draft && draft.date === STREET_DATE ? '내 1면에서 보기 →' : '영수증 뽑으러 가기 →'}</Link>
      </div>
      : <p className={styles.foot}>ⓘ {STREET_TOTAL}곳 중 {STREET_TOTAL}곳의 스탬프를 모으면, 오늘의 거리가 내 1면에 완성됩니다.</p>}
  </div>;
}
