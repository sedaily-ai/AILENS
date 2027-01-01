'use client';

import { useId, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import NextImage from 'next/image';
import Link from 'next/link';
import { SITE_URL } from '@/shared/constants/site';
import { printerSound } from '../birthday/lib/printerSound';
import { canvasBlob, deliverImage, loadImageFonts } from '../birthday/lib/receiptImage';
import { useSoundOn } from '../birthday/lib/useSoundOn';
import { InkFilter } from '../birthday/InkFilter';
import { StampCelebration, type CelebrationContent } from '../birthday/StampCelebration';
import { ArticleModal } from './ArticleModal';
import { MEMORY_PATHS, publicIssuePath } from './data/memoryRoutes';
import { ArchiveIssue } from './ArchiveIssue';
import { archivedPaper, anniversaries, nearestPaper } from './data/paperCalendar';
import { newspaperImageUrl } from '../birthday/lib/birthdayNewspaper';
import { ITEM_PRICES, itemMultiples } from '../birthday/lib/birthdayItemPrices';
import { CPI_MONTHLY } from '../birthday/data/birthdayCatalog';
import { PriceIcon } from './PriceIcon';
import { issues } from './data/dialIssues';
import { sceneImage, sources } from './data/dialStories';
import { RelatedEditions } from './RelatedEditions';
import archive from './ArchiveIssue.module.css';
import { MemoryFrontPage } from './MemoryFrontPage';
import { StoryCanvas, type SheetData } from './StoryCanvas';
import { journeys, type Journey } from './data/journeys';
import { MemoryMaker } from './MemoryMaker';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import field from './IssueDate.module.css';
import { parseDate } from '../birthday/lib/birthdayModel';
import { ArrowLeft, Bookmark, Check, ImagePlus, Printer, Download, Share2, Link2, X, Volume2, VolumeX } from 'lucide-react';

import { MemoryReceipt } from './MemoryReceipt';
import { loadDayArticles, type ArticlesState, type MemoryArticle } from './lib/dayArticles';
import { indicatorRows, loadYearFile, type IndicatorRow } from './lib/indicators';
import { nodeToBlob, useRenderedBlob } from './lib/exportPng';
import { drawMemoryImage } from './lib/memoryImage';
import { headlineOf, levelOf, levelUpAt, serialOf, type MemoryDraft } from './lib/memoryModel';
import { useDraft, useDrawer, writeDraft, readDraft } from './lib/memoryStore';
import styles from './memory.module.css';

/** 영수증이 밀려 나오는 시간(ms)과 칸 수 — memory.module.css의 feedOut 애니메이션(1.4s, steps(18))과 같은 값이다. */
const FEED_MS = 1400;
const FEED_STEPS = 18;

function issue(date: string): MemoryDraft {
  return {
    date,
    original: true,
    headline: '서울경제 지면 · ' + date,
    story: '',
    visibility: 'private',
    createdAt: new Date().toISOString(),
    photo: null,
  };
}

export function MemoryResult({ sharedDate }: { sharedDate?: string }) {
  const draft = useDraft();
  const [route, setRoute] = useState<{ issue: MemoryDraft; mine: boolean; series?: Journey; from?: string } | null>(
    null,
  );
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.hash.slice(1));
      const date = params.get('date') ?? sharedDate;
      const previous = readDraft();
      const day = date && parseDate(date) ? date : (previous?.date ?? '2009-11-28');
      const series = journeys.find((j) => j.id === params.get('series') && j.days.includes(day));
      const from = params.get('from') ?? 'all';
      setRoute({
        series,
        from: ['people', 'desk'].includes(from) ? from : 'all',
        issue: issue(day),
        mine: params.get('view') === 'mine',
      });
    }
    restore();
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, [sharedDate]);
  if (!route || draft === undefined) {
    const date = sharedDate && archivedPaper(sharedDate);
    if (!date) return <p role="status">1면을 펼치는 중이에요.</p>;
    const story = issues.find(([day]) => day === date);
    return <article className="mx-auto max-w-2xl px-5 py-8">
      <h1 className="text-2xl font-bold">{date} 서울경제 1면</h1>
      {sharedDate !== date && <p>{sharedDate} 지면이 없어 가까운 발행일의 1면을 보여드립니다.</p>}
      {story && <p>{story[3]}</p>}
      <a href={SITE_URL + newspaperImageUrl(date)}>
        <NextImage unoptimized src={SITE_URL + newspaperImageUrl(date)} alt={date + ' 서울경제신문 1면' + (story ? ' · ' + story[2] : '')}
          width={768} height={1086} style={{ width: '100%', height: 'auto' }} />
      </a>
      <nav aria-label="다른 해 같은 날">{anniversaries(date).map(a =>
        <Link key={a.date} className="mr-4 underline" prefetch={false} href={publicIssuePath(a.date)}>{a.date} 1면</Link>)}</nav>
    </article>;
  }
  const personal =
    draft && !draft.original && draft.date === route.issue.date && draft.photo?.news !== '/retro-friends.png'
      ? draft
      : null;
  const current = personal ?? route.issue;
  function navigate(date: string, mine: boolean) {
    const series = route?.series?.days.includes(date) ? route.series : undefined;
    const hash =
      '#date=' + date + (series ? '&series=' + series.id + '&from=' + route?.from : '') + (mine ? '&view=mine' : '');
    if (location.hash !== hash) history.pushState(null, '', hash);
    setRoute({ issue: issue(date), mine, series, from: route?.from });
    window.scrollTo(0, 0);
  }
  return (
    <ResultBody
      key={current.createdAt + String(route.mine)}
      draft={current}
      original={!personal || !route.mine}
      series={route.series}
      from={route.from}
      navigate={navigate}
    />
  );
}

function IssueDate({ date, ready, onPick }: { date: string; ready: boolean; onPick: (date: string) => void }) {
  const [value, setValue] = useState(date);
  const [error, setError] = useState(false);
  const today = useBirthdayToday();
  const id = useId();
  const valid = parseDate(value, today);
  return (
    <form
      className={field.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) {
          setError(true);
          return;
        }
        if (value !== date || ready) onPick(value);
      }}
    >
      <label htmlFor={id}>발행일</label>
      <input
        id={id}
        type="date"
        required
        min="1900-01-01"
        max={today}
        value={value}
        aria-invalid={error}
        aria-describedby={error ? id + '-error' : undefined}
        onChange={(event) => {
          setValue(event.target.value);
          setError(false);
        }}
      />

      <button type="submit" disabled={value === date && !ready}>
        <Printer size={16} />
        {value === date ? '다시 뽑기' : '이날 뽑기'}
      </button>
      {error && (
        <small id={id + '-error'} role="alert">
          1900년 1월 1일부터 오늘까지 실제 날짜를 입력해 주세요.
        </small>
      )}
    </form>
  );
}

function ResultBody({
  series,
  from,
  draft,
  original,
  navigate,
}: {
  series?: Journey;
  from?: string;
  draft: MemoryDraft;
  original: boolean;
  navigate: (date: string, mine: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  function edit() {
    setEditing(true);
    dialog.current?.showModal();
  }
  const { items, save } = useDrawer();
  const [soundOn, setSoundOn] = useSoundOn();
  const [rows, setRows] = useState<IndicatorRow[] | null>(null);
  const [articles, setArticles] = useState<ArticlesState>({ status: 'loading' });
  const [opened, setOpened] = useState<MemoryArticle | null>(null);
  const [celebrate, setCelebrate] = useState<CelebrationContent | null>(null);
  const [status, setStatus] = useState('');
  const [phase, setPhase] = useState<'waiting' | 'printing' | 'ready'>('waiting');
  const machine = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const draftSerial = serialOf(draft.date, draft.createdAt);
  const savedItem =
    items.find((item) =>
      original ? item.original && item.date === draft.date : !item.original && item.serial === draftSerial,
    ) ?? null;
  const serial = savedItem?.serial ?? draftSerial;
  const memories = items.filter(
    (item) => item.date === draft.date && !item.original && item.photo?.thumb !== '/retro-friends.png',
  );
  const level = savedItem ? levelOf(items.length) : Math.max(1, levelOf(items.length + 1));
  const headline = headlineOf(draft.headline);
  const subline = draft.story.trim().split('\n')[0]?.slice(0, 30) || undefined;

  // 원본 지면은 신문이 없는 날이면 가장 가까운 발행일의 1면과 기사를 함께 보여 준다. 보관된 1면이 없으면 null.
  const archived = nearestPaper(draft.date);
  const paperDate = original ? archived ?? draft.date : draft.date;

  // 날짜가 바뀔 때마다 그날의 지표(연도 파일)와 기사 3건을 받는다. 같은 날짜로 돌아오면 이전 결과를 쓰지 않도록 취소 표시를 둔다.
  useEffect(() => {
    let cancelled = false;
    void loadYearFile(Number(draft.date.slice(0, 4))).then((file) => {
      if (!cancelled) setRows(indicatorRows(draft.date, file));
    });
    void loadDayArticles(paperDate).then((state) => {
      if (!cancelled) setArticles(state);
    });
    return () => {
      cancelled = true;
      setRows(null);
      setArticles({ status: 'loading' });
    };
  }, [draft.date, paperDate]);

  // 모바일에서는 프린터가 보일 때까지 자동 출력을 기다린다.
  const feedPaper = useCallback(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timers.current.forEach(window.clearTimeout);
    setPhase(reduced ? 'ready' : 'printing');
    timers.current = reduced ? [] : [window.setTimeout(() => setPhase('ready'), FEED_MS + 700)];
    if (!soundOn) return;
    const feed = reduced ? 0 : FEED_MS;
    printerSound.unlock();
    if (feed) printerSound.feed(feed, FEED_STEPS);
    timers.current.push(
      window.setTimeout(() => printerSound.tear(), feed),
      window.setTimeout(() => printerSound.ding(), feed + 140),
      window.setTimeout(() => printerSound.stamp(), feed + 420),
    );
  }, [soundOn]);

  useEffect(() => {
    if (rows === null || phase !== 'waiting' || !machine.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        feedPaper();
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    observer.observe(machine.current);
    return () => observer.disconnect();
  }, [rows, phase, feedPaper]);
  useEffect(
    () => () => {
      timers.current.forEach(window.clearTimeout);
      printerSound.motorOff();
    },
    [],
  );

  // 9:16 PNG는 미리 만들어 둔다 — 공유 창은 버튼을 누른 순간에 열어야 한다. 화면 밖에 원본 크기로 올린 스토리 캔버스를
  // html-to-image로 찍고(스펙 §2.5), 실패하면(iOS Safari 등) Canvas 2D로 직접 그려 내려간다.
  const storyNode = useRef<HTMLDivElement>(null);
  const sheet: SheetData = {
    date: draft.date,
    headline,
    serial,
    createdAt: draft.createdAt,
    visibility: draft.visibility,
    level,
    preview: !savedItem,
    newsPhoto: draft.photo?.news ?? null,
    receiptPhoto: draft.photo?.receipt === '/retro-friends.png' ? null : (draft.photo?.receipt ?? null),
    articles,
    rows,
  };
  const exportReady = !original && rows !== null && articles.status !== 'loading';
  const image = useRenderedBlob(
    exportReady ? `${serial}-${level}-${savedItem ? 's' : 'p'}-${rows.length}-${articles.status}` : null,
    async () => {
      // 외부 폰트의 CSS 규칙은 브라우저에서 읽을 수 없어 직접 그린다.
      const externalSheet = Array.from(document.styleSheets).some(
        (sheet) => sheet.href && new URL(sheet.href, location.href).origin !== location.origin,
      );
      if (storyNode.current && !externalSheet) {
        try {
          return await nodeToBlob(storyNode.current, 1080, 1920);
        } catch {
          /* 아래 Canvas 2D로 */
        }
      }
      await loadImageFonts(`서울경제 나만의 특별판 ${headline} 영수증 수집가`);
      const canvas = document.createElement('canvas');
      await drawMemoryImage(canvas, {
        date: draft.date,
        headline,
        subline,
        serial,
        createdAt: draft.createdAt,
        visibility: draft.visibility,
        level,
        preview: !savedItem,
        newsPhoto: draft.photo?.news ?? null,
        receiptPhoto: draft.photo?.receipt === '/retro-friends.png' ? null : (draft.photo?.receipt ?? null),
        articles: articles.status === 'ok' ? articles.articles : [],
        rows: rows ?? [],
      });
      return canvasBlob(canvas);
    },
  );

  async function downloadPng(mode: 'save' | 'share') {
    if (!image.blob.current) {
      setStatus('이미지를 만드는 중이에요. 잠시 뒤 다시 눌러 주세요.');
      return;
    }
    const done = await deliverImage(image.blob.current, `lens-timemachine-${serial}.png`, mode, {
      title: '서울경제 타임머신',
      text: `${headline} · 서울경제 타임머신`,
      url: `${SITE_URL}${MEMORY_PATHS.maker}`,
    });
    setStatus(done === 'shared' ? '공유했어요.' : done === 'saved' ? '9:16 이미지로 저장했어요.' : '');
  }
  async function shareIssue() {
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({
        title: draft.date + ' 서울경제 1면',
        url: SITE_URL + publicIssuePath(draft.date),
      });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) await copyLink();
    }
  }
  async function copyLink() {
    // 서버가 없어 1면·사진·사연은 링크에 담지 못한다. 같은 날짜로 만들어 볼 수 있는 링크만 복사한다.
    const link = SITE_URL + publicIssuePath(draft.date);
    try {
      await navigator.clipboard.writeText(link);
      setStatus('그날의 신문 링크를 복사했어요. 내 사진과 사연은 포함되지 않아요.');
    } catch {
      setStatus(`복사하지 못했어요. 직접 복사해 주세요: ${link}`);
    }
  }
  function saveDrawer() {
    const target = original && !draft.original ? issue(draft.date) : draft;
    const added = save(target);
    if (!added) {
      setStatus(
        savedItem ? '이미 보관함에 있어요.' : '보관함이 가득 찼어요. 보관함에서 기록을 빼고 다시 저장해 주세요.',
      );
      return;
    }
    const up = levelUpAt(items.length);
    setStatus(`내 보관함에 담았어요. (${items.length + 1}장)`);
    if (up) {
      setCelebrate({
        label: '영수증 수집가',
        big: `Lv.${up}`,
        foot: up === 1 ? '첫 기록' : '승급',
        title: `수집가 Lv.${up} 달성!`,
        sub: up === 1 ? '첫 기록을 보관함에 넣었어요' : `보관함에 ${items.length + 1}장을 모았어요`,
      });
      if (soundOn) printerSound.fanfare();
    }
  }
  function printDate(date: string) {
    if (date === draft.date) {
      feedPaper();
      return;
    }
    pickDate(date);
  }
  function pickDate(date: string) {
    if (!original) writeDraft({ ...draft, date, createdAt: new Date().toISOString() });
    navigate(date, !original);
  }
  useEffect(() => {
    if (!status) return;
    const id = window.setTimeout(() => setStatus(''), 4800);
    return () => window.clearTimeout(id);
  }, [status]);
  const year = Number(draft.date.slice(0, 4));
  const annual = sources.get(year);
  const story = annual?.date === draft.date ? annual : undefined;
  const fallback = [...issues].reverse().find(([day]) => Number(day.slice(0, 4)) <= year);
  const backdrop = sceneImage(annual ? year : Number(fallback?.[0].slice(0, 4) ?? 1960));
  const dialUrl = MEMORY_PATHS.maker + '#year=' + draft.date;
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = matchMedia('(max-width:720px)');
    const onSize = () => setPhone(query.matches && !document.documentElement.hasAttribute('data-classic'));
    onSize();
    query.addEventListener('change', onSize);
    return () => query.removeEventListener('change', onSize);
  }, []);
  const issueDate = articles.status === 'ok' ? (articles.substitutedFor ?? paperDate) : paperDate;
  const stories = original && (
    <section id="day-stories" className={archive.stories}>
      <div className={archive.recordTitle}>
        <h2>그날의 주요 기사</h2>
        <span>{issueDate === draft.date ? issueDate : '대체 지면 · ' + issueDate}</span>
      </div>
      <ArticlesTab key={issueDate} articles={articles} onOpen={setOpened} onPickDate={pickDate} />
    </section>
  );
  return (
    <div className={styles.press}>
      <InkFilter />
      {series && (
        <nav aria-label="컬렉션 지면" className={archive.sequence}>
          <Link href={'/timemachine#shelf=' + from}>← 컬렉션</Link>
          <strong>{series.title}</strong>
          <div>
            {series.days.map((day) => (
              <button
                key={day}
                aria-current={draft.date === day ? 'page' : undefined}
                onClick={() => navigate(day, false)}
              >
                {day.replaceAll('-', '.')}
              </button>
            ))}
          </div>
        </nav>
      )}
      <header className={archive.scene} style={{ backgroundImage: `url(${backdrop})` }}>
        <div>
          <time dateTime={draft.date}>{draft.date.replaceAll('-', ' . ')}{story && !story.articleId && '　 /　' + story.source}</time>
          <h1>{original ? story?.title ?? '그날의 서울경제' : '나만의 특별판'}</h1>
          {original && story && <p>{story.note}</p>}
        </div>
        <small>시대 배경 · AI 재현</small>
      </header>
      <p role="status" className={archive.feedback}>
        {status}
      </p>
      <div className={`${styles.spread} ${archive.edition}`} data-original={original || undefined}>
        <div className={styles.leftSheet}>
          {!original ? (
            <MemoryFrontPage
              date={draft.date}
              headline={headline}
              subline={subline}
              photo={draft.photo?.news ?? null}
              articles={articles}
              onOpenArticle={setOpened}
              onPickDate={pickDate}
            />
          ) : (
            <div className={archive.archive}>
              {paperDate !== draft.date && <p role="note" className={archive.substitute}>{draft.date.replaceAll('-', '.')}에는 신문이 나오지 않아 가장 가까운 {paperDate.replaceAll('-', '.')} 지면을 보여 드려요.</p>}
              <ArchiveIssue key={paperDate} date={paperDate} />
            </div>
          )}
          <div className={archive.issueBar}>
            {original && <button className={archive.shareDay} onClick={() => void shareIssue()}>
              <Share2 size={16} /> 지면 공유
            </button>}
            {!draft.original && (
              <button onClick={() => navigate(draft.date, original)}>
                {original ? '내 특별판 보기' : '원본 지면 보기'}
              </button>
            )}
            {!original && (
              <button onClick={edit}><ImagePlus size={16}/>특별판 편집</button>
            )}
            {savedItem ? (
              <Link href={MEMORY_PATHS.drawer + '#issue=' + encodeURIComponent(savedItem.id)} className={archive.saved}>
                <Check size={16}/> 내 보관함 보기
              </Link>
            ) : (
              <button className={archive.primary} onClick={saveDrawer}>
                <Bookmark size={16} /> 보관함에 담기
              </button>
            )}
          </div>
        </div>
        {phone && stories}
        <div className={archive.rail}>
          <div className={styles.stubPaper} data-phase={phase} ref={machine}>
            <div id="receipt-machine" className={styles.machine}>
              <div className={styles.machineTop}>
                <b>추억 영수증</b>
                <button
                  type="button"
                  aria-label="출력 소리"
                  aria-pressed={soundOn}
                  onClick={() => {
                    setSoundOn(!soundOn);
                    if (!soundOn) printerSound.unlock();
                  }}
                >
                  {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
                </button>
                <span aria-live="polite">
                  {phase === 'printing' ? '출력 중' : phase === 'waiting' ? '준비 중' : '출력 완료'}
                </span>
              </div>
              <IssueDate date={draft.date} onPick={printDate} ready={phase === 'ready'} />
              <div className={styles.paperSlot} aria-hidden="true" />
            </div>
            <div className={styles.paperFeed}>
              <MemoryReceipt
                date={draft.date}
                serial={serial}
                createdAt={draft.createdAt}
                visibility={original ? 'private' : draft.visibility}
                photo={
                  original || draft.photo?.receipt === '/retro-friends.png' ? null : (draft.photo?.receipt ?? null)
                }
                rows={rows}
                level={level}
                preview={!savedItem}
                printing={phase === 'printing'}
              />
            </div>
          </div>
          {original && <DayPrices date={draft.date} />}
          {original && memories.length > 0 && (
            <section className={archive.notes}>
              <h3>그날의 내 사진과 기록</h3>
              <p>
                {draft.date} · 이 브라우저에 저장한 기록 {memories.length}건
              </p>
              {memories.map((item) => (
                <details key={item.id}>
                  <summary>{item.headline}</summary>
                  {item.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.photo.thumb} alt={item.headline} />
                  )}
                  <p>{item.story}</p>
                </details>
              ))}
            </section>
          )}
        </div>
      </div>
      {!phone && stories}
      <div role="group" aria-label="지면 도구" className={styles.pressActions}>
        {original ? (
          archived && <a href={newspaperImageUrl(archived)} target="_blank" rel="noreferrer">
            지면 원본 열기 ↗
          </a>
        ) : (
          <>
            <button disabled={!image.ready} onClick={() => void downloadPng('share')}>
              <Share2 /> 공유하기
            </button>
            <button disabled={!image.ready} onClick={() => void downloadPng('save')}>
              <Download /> 다운로드
            </button>
          </>
        )}
        <button onClick={() => void copyLink()}>
          <Link2 /> 날짜 링크 복사
        </button>
        <button onClick={() => window.print()} disabled={!rows}>
          <Printer /> 영수증 인쇄
        </button>
      </div>
      {original && <RelatedEditions date={issueDate} onPick={pickDate} />}
      <footer className={archive.returnBar}>
        <Link href={dialUrl}><ArrowLeft size={16}/> 다른 날짜 고르기</Link>
        <Link href={MEMORY_PATHS.collections}>컬렉션 보기 →</Link>
      </footer>
      <dialog ref={dialog} className={styles.editor} aria-label="나만의 1면 편집" onClose={() => setEditing(false)}>
        <button className={styles.closeEditor} aria-label="편집 닫기" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        {editing && (
          <MemoryMaker
            initial={draft.original ? { ...draft, headline: '' } : draft}
            done={() => {
              dialog.current?.close();
              navigate(readDraft()?.date ?? draft.date, true);
            }}
          />
        )}
      </dialog>
      {exportReady && (
        <div className={styles.offscreen} aria-hidden="true">
          <StoryCanvas data={sheet} nodeRef={storyNode} />
        </div>
      )}
      {rows && (
        <PrintSheet
          draft={original ? { ...draft, photo: null, visibility: 'private' } : draft}
          serial={serial}
          rows={rows}
          level={level}
          preview={!savedItem}
        />
      )}
      {opened && <ArticleModal article={opened} date={issueDate} onClose={() => setOpened(null)} />}
      {celebrate && <StampCelebration content={celebrate} onClose={() => setCelebrate(null)} />}
    </div>
  );
}

function DayPrices({ date }: { date: string }) {
  const entries = itemMultiples(date).filter(item => ['jajangmyeon', 'bus', 'subway'].includes(item.id));
  if (!entries.length) return null;
  const period = CPI_MONTHLY[date.slice(0, 7)] === undefined ? date.slice(0, 4) + '년 평균' : date.slice(0, 7);
  return (
    <section className={archive.cost}>
      <h2>그때와 지금의 생활 물가</h2>
      <p>서울 · {period} 대비 {ITEM_PRICES.now.replace('-', '년 ').replace(' 0', ' ')}월</p>
      <ul>
        {entries.map(item => {
          const change = Math.round((item.multiple - 1) * 100);
          const label = item.multiple >= 1.1 ? item.multiple.toFixed(1) + '배'
            : change === 0 ? '변동 없음' : Math.abs(change) + (change > 0 ? '% 상승' : '% 하락');
          return <li key={item.id}><PriceIcon id={item.id} size={42}/>{item.name}<strong>{label}</strong></li>;
        })}
      </ul>
      <small>국가데이터처 · 품목별 소비자물가지수 기준</small>
    </section>
  );
}

function ArticlesTab({
  articles,
  onOpen,
  onPickDate,
}: {
  articles: ArticlesState;
  onOpen: (article: MemoryArticle) => void;
  onPickDate: (date: string) => void;
}) {
  if (articles.status === 'loading')
    return (
      <p className={styles.skeleton} role="status">
        그날 서울경제 기사를 찾고 있어요.
      </p>
    );
  if (articles.status === 'error')
    return (
      <p className={styles.frontNotice} role="status">
        그날 기사를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
      </p>
    );
  if (articles.status === 'empty') {
    return (
      <div className={styles.frontNotice} role="status">
        <p>이 날짜에 별도로 읽을 수 있는 기사 본문이 없습니다.</p>
        {articles.suggestions.length > 0 && (
          <div className={styles.chips}>
            {articles.suggestions.map((day) => (
              <button key={day} type="button" className={styles.chip} onClick={() => onPickDate(day)}>
                {day.replaceAll('-', '.')} 보기
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <ul className={archive.columns}>
      {articles.articles.map((article, i) => (
        <li key={article.id}>
          <button onClick={() => onOpen(article)} aria-haspopup="dialog">
            <small>
              <b>{String(i + 1).padStart(2, '0')}</b> {article.section}
            </small>
            <strong>{article.title}</strong>
            <span>{article.summary}</span>
            <em>기사 읽기 →</em>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** 종이 인쇄용 영수증 — 화면에는 보이지 않고 인쇄할 때만 나온다. 페이지 나머지를 빼려면 body 바로 아래에 있어야 해서 포털로 옮긴다. */
function PrintSheet({
  draft,
  serial,
  rows,
  level,
  preview,
}: {
  draft: MemoryDraft;
  serial: string;
  rows: IndicatorRow[];
  level: number;
  preview: boolean;
}) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div data-receipt-print className={`${styles.root} ${styles.printOnly}`} aria-hidden="true">
      <style>
        {
          '@media print { body > *:not([data-receipt-print]) { display: none !important; } html, body { background: #fff !important; } @page { size: auto; margin: 12mm; } }'
        }
      </style>
      <MemoryReceipt
        date={draft.date}
        serial={serial}
        createdAt={draft.createdAt}
        visibility={draft.visibility}
        photo={draft.photo?.receipt === '/retro-friends.png' ? null : (draft.photo?.receipt ?? null)}
        rows={rows}
        level={level}
        preview={preview}
      />
    </div>,
    document.body,
  );
}
