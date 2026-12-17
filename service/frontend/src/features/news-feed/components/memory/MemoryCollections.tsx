'use client';
import { ArchiveIssue } from './ArchiveIssue';
import { SnackShop } from "./SnackShop";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { weekdayOf } from '../birthday/lib/birthdayFrontPage';
import { InkFilter } from '../birthday/InkFilter';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { SEED_COLLECTIONS, type SeedCollection } from './data/seedCollections';
import { MemoryFrontPage } from './MemoryFrontPage';
import { MemoryReceipt } from './MemoryReceipt';
import { ArticleModal } from './ArticleModal';
import { loadDayArticles, type ArticlesState, type MemoryArticle } from './lib/dayArticles';
import { indicatorRows, loadYearFile, type IndicatorRow } from './lib/indicators';
import { levelOf, untilNextLevel, type DrawerItem } from './lib/memoryModel';
import { useDrawer, useEmpathy } from './lib/memoryStore';
import styles from './memory.module.css';

const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
const stripLines = ['3,000', '1,500', '4,200', '800', '12,000', '2,100', '650'];

/** 열려 있는 서랍 하나 — 시드(서울경제 큐레이션) 또는 내 기록. */
type Open = { kind: 'seed'; seed: SeedCollection } | { kind: 'mine'; item: DrawerItem };

/** 사람들의 컬렉션(스펙 3.3) — 신문·영수증이 겹쳐 쌓인 덱 그리드. 덱을 누르면 서랍이 열린다. */
export function MemoryCollections() {
  const [open, setOpen] = useState<Open | null>(null);
  return <div>
    <InkFilter />
    <header className={styles.pageHead}>
      <h1>다른 사람들의 기록 서랍</h1>
      <p className={styles.sectionSub}>사람들의 소중한 순간이 담긴 신문과 영수증을 만나보세요. 지금은 서울경제가 고른 기록을 먼저 보여 드려요.</p>
    </header>
    <ul className={styles.deckGrid}>
      {SEED_COLLECTIONS.map(seed => <li key={seed.id}>
        <button type="button" className={styles.deck} onClick={() => setOpen({ kind: 'seed', seed })} aria-label={`${seed.headline} 서랍 열기`}>
          <Deck date={seed.date} headline={seed.headline} cover={null} />
          <span className={styles.deckMeta}>
            <span className={styles.wax} aria-label={`수집가 Lv.${seed.level}`}>Lv.{seed.level}</span>
            <span>
              <span className={styles.deckTitle}>{seed.headline}<span className={styles.curated}>서울경제 큐레이션</span></span>
              <br /><span className={styles.deckBy}>수집 {seed.count}장 · by. {seed.nickname}</span>
            </span>
            <span className={styles.deckArrow} aria-hidden="true">→</span>
          </span>
        </button>
      </li>)}
    </ul>
    {open && open.kind === 'seed' && <Drawer open={open} level={open.seed.level} onClose={() => setOpen(null)} />}
  </div>;
}

/** 내 서랍 — 내가 저장한 기록과 수집가 레벨. */
export function MemoryDrawer() {
  const { items, remove } = useDrawer();
  const [open, setOpen] = useState<Open | null>(null);
  const level = levelOf(items.length);
  const next = untilNextLevel(items.length);
  return <div>
    <InkFilter />
    <header className={styles.pageHead}>
      <h1>내 서랍</h1>
      <p className={styles.sectionSub}>저장한 신문과 영수증이 이 기기에 모여요. 기록이 쌓일수록 수집가 레벨이 올라가요.</p>
    </header>
    <SnackShop drawer />
    <div className={styles.drawerSummary}>
      <span className={styles.wax} aria-label={level ? `수집가 Lv.${level}` : '아직 인장 없음'}>{level ? `Lv.${level}` : '—'}</span>
      <p><b>{items.length}장</b> 모았어요{next !== null ? ` · 다음 레벨(Lv.${level + 1})까지 ${next}장` : ' · 최고 레벨이에요'}</p>
    </div>
    {items.length === 0
      ? <div className={styles.drawerEmpty}>
        <p>아직 저장한 신문이 없어요.</p>
        <Link className={styles.action} data-primary href={MEMORY_PATHS.maker}>나만의 1면 만들기</Link>
      </div>
      : <ul className={styles.deckGrid}>
        {items.map(item => <li key={item.id}>
          <button type="button" className={styles.deck} onClick={() => setOpen({ kind: 'mine', item })} aria-label={`${item.headline} 서랍 열기`}>
            <Deck date={item.date} headline={item.headline} cover={item.photo?.thumb ?? null} />
            <span className={styles.deckMeta}>
              <span className={styles.wax} aria-hidden="true">{item.visibility === 'public' ? '공개' : '나만'}</span>
              <span>
                <span className={styles.deckTitle}>{item.headline}</span>
                <br /><span className={styles.deckBy}>{koDate(item.date)}</span>
              </span>
              <span className={styles.deckArrow} aria-hidden="true">→</span>
            </span>
          </button>
        </li>)}
      </ul>}
    {open && open.kind === 'mine' && <Drawer open={open} level={Math.max(1, level)} onClose={() => setOpen(null)} onRemove={() => { remove(open.item.id); setOpen(null); }} />}
  </div>;
}

/** 겹쳐 쌓인 신문 덱 — 맨 위 커버 1면과 뒤에 겹친 신문, 옆으로 삐져나온 영수증. */
function Deck({ date, headline, cover }: { date: string; headline: string; cover: string | null }) {
  return <span className={styles.deckStack}>
    <span className={styles.strip} aria-hidden="true">{stripLines.map((line, index) => <span key={index}>{line}<br /></span>)}</span>
    <span className={`${styles.layer} ${styles.layerBack}`} aria-hidden="true" />
    <span className={`${styles.layer} ${styles.layerMid}`} aria-hidden="true" />
    <span className={styles.cover}>
      <span className={styles.coverName}>서울경제</span>
      <span className={styles.coverDate}>{koDate(date)} {weekdayOf(date)}요일</span>
      <span className={styles.coverHeadline}>{headline}</span>
      <span className={styles.coverArt}>
        {/* 서랍용 작은 사본(데이터 URL). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover ? <img src={cover} alt="" /> : <span className={styles.coverArtEmpty}>그날의 1면</span>}
      </span>
    </span>
  </span>;
}

/** 서랍 상세 — 신문 1면 · 영수증 · 기억 한 줄 메모 · 그날 서울경제 기사 링크(스펙 3.3). */
function Drawer({ open, level, onClose, onRemove }: { open: Open; level: number; onClose: () => void; onRemove?: () => void }) {
  const date = open.kind === 'seed' ? open.seed.date : open.item.date;
  const headline = open.kind === 'seed' ? open.seed.headline : open.item.headline;
  const memo = open.kind === 'seed' ? open.seed.memo : open.item.story;
  const serial = open.kind === 'seed' ? `${date.replaceAll('-', '')}-000000` : open.item.serial;
  const owner = open.kind === 'seed' ? `${open.seed.nickname}님의 서랍` : '내 서랍';
  const [rows, setRows] = useState<IndicatorRow[] | null>(null);
  const [articles, setArticles] = useState<ArticlesState>({ status: 'loading' });
  const [article, setArticle] = useState<MemoryArticle | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { ids, toggle } = useEmpathy();

  useEffect(() => {
    let cancelled = false;
    void loadYearFile(Number(date.slice(0, 4))).then(file => { if (!cancelled) setRows(indicatorRows(date, file)); });
    void loadDayArticles(date).then(state => { if (!cancelled) setArticles(state); });
    return () => { cancelled = true; };
  }, [date]);
  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !article && !document.querySelector('dialog[open]')) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, article]);

  // 시드 영수증의 시각은 한국 시간 0시로 맞춘다(만든 시각이 따로 없다).
  const seedCreatedAt = new Date(Date.parse(`${date}T00:00:00Z`) - 9 * 3_600_000).toISOString();
  return <>
    <div className={styles.backdrop} onClick={onClose}>
    <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={`${owner}: ${headline}`} onClick={event => event.stopPropagation()}>
      <div className={styles.sheetHead}>
        <h2>{owner}</h2>
        <span>{koDate(date)}{open.kind === 'seed' ? ' · 서울경제 큐레이션' : ''}</span>
        <button ref={close} type="button" className={styles.close} onClick={onClose} aria-label="닫기">닫기</button>
      </div>
      <div className={styles.sheetBody}>
        <div>
          <p className={styles.sheetLabel}>신문 1면</p>
          {open.kind==='mine' && open.item.original ? <ArchiveIssue date={date}/> : <MemoryFrontPage date={date} headline={headline} photo={open.kind === 'mine' ? open.item.photo?.thumb ?? null : null} articles={articles} onOpenArticle={setArticle} onPickDate={() => undefined} />}
        </div>
        <div>
          <p className={styles.sheetLabel}>영수증</p>
          <MemoryReceipt date={date} serial={serial} createdAt={open.kind === 'mine' ? open.item.savedAt : seedCreatedAt} visibility={open.kind === 'mine' ? open.item.visibility : 'public'}
            handle={open.kind === 'seed' ? open.seed.nickname : undefined} photo={open.kind === 'mine' ? open.item.photo?.receipt ?? null : null} rows={rows} level={level} />
        </div>
        <div>
          <p className={styles.sheetLabel}>기억 한 줄</p>
          <div className={styles.note}>
            {memo ? memo.split('\n').map((line, index) => <p key={index}>{line}</p>) : <p>남긴 메모가 없어요.</p>}
            <p className={styles.noteDate}>— {date.replaceAll('-', '.')} —</p>
          </div>
          {open.kind === 'seed' && <Empathy count={open.seed.empathy} stamped={ids.includes(open.seed.id)} onToggle={() => toggle(open.seed.id)} />}
        </div>
      </div>
      <div className={styles.sheetArticles}>
        <b>이 날의 서울경제 기사</b>
        {articles.status === 'ok' ? articles.articles.map(item => item.href
          ? <a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer">{item.title} →</a>
          : <button key={item.id} type="button" className={styles.more} onClick={() => setArticle(item)}>{item.title} →</button>)
          : <span>{articles.status === 'loading' ? '기사를 찾고 있어요.' : '그날 지면 아카이브가 비어 있어요.'}</span>}
        {onRemove && <button type="button" className={styles.removeLink} onClick={onRemove}>이 기록을 서랍에서 빼기</button>}
      </div>
    </div>
    </div>
    {article && <ArticleModal article={article} date={date} onClose={() => setArticle(null)} />}
  </>;
}

/** '나도 그날 기억나요' — 남의 서랍에 공감 스탬프를 찍는다. 다시 누르면 지운다. 스탬프 수에 내 것이 더해져 보인다. */
function Empathy({ count, stamped, onToggle }: { count: number; stamped: boolean; onToggle: () => void }) {
  return <div className={styles.empathy}>
    <button type="button" className={styles.empathyButton} aria-pressed={stamped} onClick={onToggle}>
      {stamped ? <span className={styles.empathyMark} aria-hidden="true">기억나요</span> : null}
      나도 그날 기억나요
    </button>
    <p className={styles.empathyCount}>공감 스탬프 <b>{count + (stamped ? 1 : 0)}</b></p>
  </div>;
}
