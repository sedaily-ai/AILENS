'use client';

import { CollectionIndex } from './CurationShelf';
import index from './collectionIndex.module.css';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { weekdayOf } from '../birthday/lib/birthdayFrontPage';
import { newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import { InkFilter } from '../birthday/InkFilter';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { SEED_COLLECTIONS, type SeedCollection } from './data/seedCollections';
import type { Journey } from './data/journeys';
import { MemoryFrontPage } from './MemoryFrontPage';
import { MemoryReceipt } from './MemoryReceipt';
import { ArticleModal } from './ArticleModal';
import { loadDayArticles, type ArticlesState, type MemoryArticle } from './lib/dayArticles';
import { indicatorRows, loadYearFile, type IndicatorRow } from './lib/indicators';
import { type DrawerItem } from './lib/memoryModel';
import { useDrawer, useEmpathy } from './lib/memoryStore';
import { PaperStack } from './PaperStack';
import styles from './memory.module.css';
import viewer from './collectionViewer.module.css';

const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
const illustrations: Record<string,string> = {
  imf: '1997', worldcup: '2002', iphone: '2009', pyeongchang: '2018',
  summit: '0% 0%', lehman: '100% 0%', g20: '0% 50%', alphago: '100% 50%',
  impeach: '0% 100%', pandemic: '100% 100%',
};

/** 열려 있는 서랍 하나 — 시드(서울경제 큐레이션) 또는 내 기록. */
type Open = { kind: 'seed'; seed: SeedCollection } | { kind: 'mine'; item: DrawerItem } | { kind: 'journey'; journey: Journey; index: number };

/** 사람들의 컬렉션(스펙 3.3) — 신문·영수증이 겹쳐 쌓인 덱 그리드. 덱을 누르면 서랍이 열린다. */
export function MemoryCollections() {
  const [open, setOpen] = useState<Open | null>(null);
  return <div>
    <InkFilter />
    <header className={index.cover}>
      <Link href="/timemachine/topic/cur-christmas">
        <span className={index.kicker}>겨울 특집　1965 — 2025</span>
        <h1>우리가 기억하는<br/>크리스마스</h1>
        <p>신문 한 장이 5원이던 겨울부터<br/>일곱 번의 크리스마스이브를 펼쳐 보세요.</p>
        <span className={index.read}>첫 번째 겨울로 <ArrowRight size={18}/></span>
      </Link>
    </header>
    <CollectionIndex />
    <details className={index.examples}>
      <summary>독자의 하루 컬렉션 <small>예시</small></summary>
    <ul className={styles.deckGrid}>
      {SEED_COLLECTIONS.map(seed => <li key={seed.id}>
        <button type="button" className={styles.deck} onClick={() => setOpen({ kind: 'seed', seed })} aria-label={`${seed.headline} 서랍 열기`}>
          <Deck date={seed.date} headline={seed.headline} cover={null} art={illustrations[seed.id]} count={seed.count} pages={[seed.date]} />
          <span className={styles.deckMeta}>
            <span className={styles.wax} aria-label={`수집가 Lv.${seed.level}`}>Lv.{seed.level}</span>
            <span>
              <span className={styles.deckTitle}>수집 {seed.count}장 · Lv.{seed.level}</span>
              <br /><span className={styles.deckBy}>by. {seed.nickname}</span>
            </span>
            <span className={styles.deckArrow} aria-hidden="true">→</span>
          </span>
        </button>
      </li>)}
    </ul>
    </details>
    {open && open.kind === 'seed' && <Drawer open={open} level={open.seed.level} onClose={() => setOpen(null)} />}
  </div>;
}

/** 묶음 덱 목록 — 컬렉션 페이지와 타임머신 홈 선반이 함께 쓴다. onOpen 이 있으면 페이지 이동 없이 서랍을 연다(Cmd/Ctrl 클릭은 결과 화면으로 이동). */
export function JourneyDecks({ items, from, onOpen }: { items: readonly Journey[]; from: string; onOpen?: (journey: Journey) => void }) {
  return <ul className={styles.deckGrid}>
    {items.map(j => <li key={j.id}>
      <Link className={styles.deck} href={`${MEMORY_PATHS.result}#date=${j.days[0]}&series=${j.id}&from=${from}`} aria-label={`${j.title} 묶음 열기`}
        onClick={event => { if (!onOpen || event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); onOpen(j); }}>
        <Deck date={j.days[0]} headline={j.title} cover={null} art={j.cover} count={j.days.length} pages={j.days} />
        <span className={styles.deckMeta}>
          <span className={styles.wax} aria-hidden="true">{j.days.length}장</span>
          <span>
            <span className={styles.deckTitle}>{j.title}</span>
            <br /><span className={styles.deckBy}>{j.reader ? `by. ${j.reader} · 독자 예시` : '서울경제'}</span>
          </span>
          <span className={styles.deckArrow} aria-hidden="true">→</span>
        </span>
      </Link>
    </li>)}
  </ul>;
}

/** 묶음 서랍 — 홈 선반에서 페이지 이동 없이 열고, 묶음 안의 날짜를 넘겨 본다. vault 면 '내 보관함' 전체를 같은 뷰어로 본다(빼기 가능). */
export function JourneyDrawer({ journey, onClose, vault = false, startIndex = 0 }: { journey: Journey; onClose: () => void; vault?: boolean; startIndex?: number }) {
  const [index, setIndex] = useState(startIndex);
  const empty = journey.days.length === 0;
  useEffect(() => { if (empty) onClose(); }, [empty, onClose]);
  if (empty) return null;
  return <Drawer open={{ kind: 'journey', journey, index: Math.min(index, journey.days.length - 1) }} level={1} vault={vault} onClose={onClose} onDay={setIndex} />;
}

/** 내가 남긴 기록 하나(특별판 등)를 같은 틀로 연다. */
export function MineDrawer({ item, level, onClose, onRemove }: { item: DrawerItem; level: number; onClose: () => void; onRemove: () => void }) {
  return <Drawer open={{ kind: 'mine', item }} level={Math.max(1, level)} onClose={onClose} onRemove={onRemove} />;
}

/** 겹쳐 쌓인 신문 덱 — 맨 위 커버 1면과 뒤에 겹친 신문, 옆으로 삐져나온 영수증. */
/** 실제 지면 사진 — 사진이 없는 날짜(404)면 숨겨서 아래에 깔린 그린 표지가 그대로 보이게 한다. */
function PageImage({ date, className }: { date: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={newspaperThumbUrl(date)} alt="" loading="lazy" draggable={false} onError={event => { event.currentTarget.hidden = true; }} />;
}

function Deck({ date, headline, cover, art, count, pages }: { date: string; headline: string; cover: string | null; art?: string; count: number; pages?: readonly string[] }) {
  const panorama = art && !art.includes('%');
  return <span className={styles.deckStack}>
    <span className={styles.strip} aria-hidden="true">SEOUL ECONOMY<br/>NEWS RECEIPT<br/>{date}<br/>---------------<br/>최저시급<br/>원/달러 환율<br/>당시 물가<br/>---------------<br/>기록 번호<br/>{date.replaceAll('-', '')}</span>
    {count >= 5 && <span className={styles.extraSlip} aria-hidden="true" />}
    {count >= 10 && <span className={styles.extraPaper} aria-hidden="true" />}
    <span className={`${styles.layer} ${styles.layerBack}`} aria-hidden="true">{pages?.[2] && <PageImage date={pages[2]} className={styles.layerImg} />}</span>
    <span className={`${styles.layer} ${styles.layerMid}`} aria-hidden="true">{pages?.[1] && <PageImage date={pages[1]} className={styles.layerImg} />}</span>
    <span className={styles.cover}>
      {pages?.[0] && <PageImage date={pages[0]} className={styles.coverReal} />}
      <span className={styles.coverName}>서울경제</span>
      <span className={styles.coverDate}>{koDate(date)} {weekdayOf(date)}요일</span>
      <span className={styles.coverKicker}>그날의 기록</span>
      <span className={styles.coverHeadline}>{headline}</span>
      <span className={styles.coverArt}>
        {/* 서랍용 작은 사본(데이터 URL). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover ? <img src={cover} alt="" /> : art ? <span className={styles.engraving} style={panorama ? {backgroundImage:'url(/timemachine/eras/'+art+'.webp)'} : {backgroundPosition:art,backgroundSize:'203% 305%'}}/> : <span className={styles.engraving} style={{backgroundImage:'url(/edition-seoul.svg)'}}/>}
      </span>
      <span className={styles.coverFoot}><span>서울경제</span><span>타임머신</span><span>{date.slice(0,4)}년</span></span>
    </span>
  </span>;
}

/** 서랍 상세 — 신문 1면 · 영수증 · 기억 한 줄 메모 · 그날 서울경제 기사 링크(스펙 3.3). */
function Drawer({ open, level, vault = false, onClose, onRemove, onDay }: { open: Open; level: number; vault?: boolean; onClose: () => void; onRemove?: () => void; onDay?: (index: number) => void }) {
  const date = open.kind === 'seed' ? open.seed.date : open.kind === 'journey' ? open.journey.days[open.index] : open.item.date;
  const headline = open.kind === 'seed' ? open.seed.headline : open.kind === 'journey' ? open.journey.title : open.item.headline;
  const dayNote = open.kind === 'journey' ? open.journey.notes?.[open.index] : undefined;
  const curated = open.kind === 'journey' && !!open.journey.curated;
  const memo = dayNote ? dayNote : open.kind === 'seed' ? open.seed.memo : open.kind === 'journey' ? `${vault ? '내 보관함' : '묶음'} ${open.journey.days.length}장 중 ${open.index + 1}번째 지면` : open.item.story;
  const serial = open.kind === 'mine' ? open.item.serial : `${date.replaceAll('-', '')}-000000`;
  const owner = open.kind === 'seed' ? `${open.seed.nickname}님의 컬렉션` : open.kind === 'journey' ? (curated ? open.journey.title : vault ? '내 보관함' : open.journey.reader ? `${open.journey.reader}님의 컬렉션` : '서울경제 컬렉션') : '내 기록';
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
    const trigger = document.activeElement;
    return () => { if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !article && !document.querySelector('dialog[open]')) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, article]);

  // 시드 영수증의 시각은 한국 시간 0시로 맞춘다(만든 시각이 따로 없다).
  const seedCreatedAt = new Date(Date.parse(`${date}T00:00:00Z`) - 9 * 3_600_000).toISOString();
  const { items, save, remove } = useDrawer();
  const [full, setFull] = useState(false);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  const original = open.kind !== 'mine' || open.item.original;
  const stackDates = open.kind === 'journey' ? open.journey.days : [date];
  const stackIndex = open.kind === 'journey' ? open.index : 0;
  const kept = items.find(item => item.original && item.date === date);
  function toggleKeep() {
    if (kept) { remove(kept.id); setFull(false); return; }
    const added = save({ date, original: true, headline: `서울경제 지면 · ${date}`, story: '', visibility: 'private', createdAt: new Date().toISOString(), photo: null });
    setFull(!added);
  }
  const actions = <>
    <Link href={`${MEMORY_PATHS.result}#date=${date}`} data-primary="">지면 펼치기 <ArrowRight /></Link>
    {open.kind !== 'mine' && (vault ? kept && <button type="button" onClick={() => kept && remove(kept.id)}><X /> 빼기</button> : <button type="button" onClick={toggleKeep}>{kept ? <Check /> : <Plus />}{kept ? '담았어요' : '내 보관함에 담기'}</button>)}
    {onRemove && <button type="button" onClick={onRemove}><X /> 이 기록 빼기</button>}
  </>;
  return <>
    <div className={viewer.scrim} onClick={onClose}>
      <div className={viewer.sheet} role="dialog" aria-modal="true" aria-label={`${owner}: ${headline}`} onClick={event => event.stopPropagation()}>
        <div className={viewer.head}>
          <h2>{owner}<small>{koDate(date)}{open.kind === 'seed' ? ' · 서울경제 예시 컬렉션' : curated ? ' · 서울경제 큐레이션' : ''}</small></h2>
          <button ref={close} type="button" className={viewer.close} onClick={onClose} aria-label="닫기"><X /></button>
        </div>
        {dayNote && <p className={viewer.dayNote}>{dayNote}<span>검수 전 예시</span></p>}
        {original
          ? <PaperStack dates={stackDates} index={stackIndex} onChange={i => onDay?.(i)} actions={actions} />
          : <div className={viewer.front}>
              <MemoryFrontPage date={date} headline={headline} photo={open.kind === 'mine' ? open.item.photo?.thumb ?? null : null} articles={articles} onOpenArticle={setArticle} onPickDate={day => window.location.assign(MEMORY_PATHS.result + '#date=' + day)} />
              <div className={viewer.frontActions}>{actions}</div>
            </div>}
        {full && <p role="alert" className={viewer.full}>보관함이 가득 찼어요. 지면을 빼고 담아 주세요.</p>}
        <div className={viewer.record}>
          <p className={viewer.recordTitle}>이 날의 기록</p>
          <div className={`${styles.sheetBody} ${viewer.recordGrid}`}>
            <div>
              <p className={styles.sheetLabel}>영수증</p>
              <MemoryReceipt date={date} serial={serial} createdAt={open.kind === 'mine' ? open.item.savedAt : seedCreatedAt} visibility={open.kind === 'mine' ? open.item.visibility : 'public'}
                handle={open.kind === 'seed' ? open.seed.nickname : open.kind === 'journey' ? open.journey.reader : undefined} photo={open.kind === 'mine' ? open.item.photo?.receipt ?? null : null} rows={rows} level={level} />
            </div>
            <div>
              <p className={styles.sheetLabel}>기억 한 줄</p>
              <div className={styles.note}>
                <b>{headline}</b>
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
          </div>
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
