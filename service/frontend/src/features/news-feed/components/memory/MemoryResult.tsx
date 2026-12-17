'use client';

import { useId, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { SITE_URL } from '@/shared/constants/site';
import { printerSound } from '../birthday/lib/printerSound';
import { canvasBlob, deliverImage, loadImageFonts } from '../birthday/lib/receiptImage';
import { useSoundOn } from '../birthday/lib/useSoundOn';
import { InkFilter } from '../birthday/InkFilter';
import { StampCelebration, type CelebrationContent } from '../birthday/StampCelebration';
import { ArticleModal } from './ArticleModal';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { ArchiveIssue } from './ArchiveIssue';
import { newspaperImageUrl } from '../birthday/lib/birthdayNewspaper';
import { StreetPost } from './StreetPost';
import { SnackShop } from './SnackShop';
import archive from './ArchiveIssue.module.css';
import { MemoryFrontPage } from './MemoryFrontPage';
import { StoryCanvas, type SheetData } from './StoryCanvas';
import { MemoryMaker } from './MemoryMaker';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import field from './IssueDate.module.css';
import { parseDate } from '../birthday/lib/birthdayModel';
import { ArrowLeft, Archive, Printer, Download, Share2, Link2, Undo2, X, Newspaper } from 'lucide-react';

import { MemoryReceipt } from './MemoryReceipt';
import { loadDayArticles, type ArticlesState, type MemoryArticle } from './lib/dayArticles';
import { indicatorRows, loadYearFile, type IndicatorRow } from './lib/indicators';
import { nodeToBlob, useRenderedBlob } from './lib/exportPng';
import { drawMemoryImage } from './lib/memoryImage';
import { headlineOf, levelOf, levelUpAt, serialOf, type MemoryDraft } from './lib/memoryModel';
import { useDraft, useDrawer, writeDraft } from './lib/memoryStore';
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

export function MemoryResult() {
  const draft = useDraft();
  const [personal, setPersonal] = useState(false);
  const [sample, setSample] = useState<MemoryDraft | null>(null);
  useEffect(() => {
    function start() {
      const date = new URLSearchParams(location.hash.slice(1)).get('date');
      setSample(issue(date && parseDate(date) ? date : '2009-11-28'));
    }
    start();
    window.addEventListener('hashchange', start);
    return () => window.removeEventListener('hashchange', start);
  }, []);
  if (!sample || draft === undefined) return <p role="status">1면을 펼치는 중이에요.</p>;
  const current =
    draft && !location.hash.includes('date=') && draft.photo?.news !== '/retro-friends.png' ? draft : sample;
  return (
    <ResultBody
      key={current.createdAt}
      draft={current}
      personal={personal}
      onEdit={() => setPersonal(true)}
      onDate={() => setPersonal(false)}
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
  draft,
  personal,
  onEdit,
  onDate,
}: {
  draft: MemoryDraft;
  personal: boolean;
  onEdit: () => void;
  onDate: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<'edit' | 'new' | null>(null);
  function edit(mode: 'edit' | 'new' = 'edit') {
    setEditing(mode);
    dialog.current?.showModal();
  }
  function finish() {
    if (location.hash.includes('date=')) history.replaceState(null, '', location.pathname + location.search);
    dialog.current?.close();
    window.scrollTo(0, 0);
  }
  const { items, save } = useDrawer();
  const [soundOn, setSoundOn] = useSoundOn();
  const [tab, setTab] = useState<'mine' | 'original'>(personal && !draft.original ? 'mine' : 'original');
  const original = tab === 'original';
  const [rows, setRows] = useState<IndicatorRow[] | null>(null);
  const [articles, setArticles] = useState<ArticlesState>({ status: 'loading' });
  const [opened, setOpened] = useState<MemoryArticle | null>(null);
  const [celebrate, setCelebrate] = useState<CelebrationContent | null>(null);
  const [status, setStatus] = useState('');
  const [phase, setPhase] = useState<'waiting' | 'printing' | 'ready'>('waiting');
  const machine = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const serial = serialOf(draft.date, draft.createdAt);
  const savedItem =
    items.find((item) =>
      original ? item.original && item.date === draft.date : !item.original && item.serial === serial,
    ) ?? null;
  const memories = items.filter(
    (item) => item.date === draft.date && !item.original && item.photo?.thumb !== '/retro-friends.png',
  );
  const level = savedItem ? levelOf(items.length) : Math.max(1, levelOf(items.length + 1));
  const headline = headlineOf(draft.headline);
  const subline = draft.story.trim().split('\n')[0]?.slice(0, 30) || undefined;

  // 날짜가 바뀔 때마다 그날의 지표(연도 파일)와 기사 3건을 받는다. 같은 날짜로 돌아오면 이전 결과를 쓰지 않도록 취소 표시를 둔다.
  useEffect(() => {
    let cancelled = false;
    void loadYearFile(Number(draft.date.slice(0, 4))).then((file) => {
      if (!cancelled) setRows(indicatorRows(draft.date, file));
    });
    void loadDayArticles(draft.date).then((state) => {
      if (!cancelled) setArticles(state);
    });
    return () => {
      cancelled = true;
      setRows(null);
      setArticles({ status: 'loading' });
    };
  }, [draft.date]);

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
  async function copyLink() {
    // 서버가 없어 1면·사진·사연은 링크에 담지 못한다. 같은 날짜로 만들어 볼 수 있는 링크만 복사한다.
    const link = `${SITE_URL}${MEMORY_PATHS.maker}#date=${draft.date}`;
    try {
      await navigator.clipboard.writeText(link);
      setStatus('이 날짜로 만들어 볼 수 있는 링크를 복사했어요. 사진과 사연은 담기지 않아요.');
    } catch {
      setStatus(`복사하지 못했어요. 직접 복사해 주세요: ${link}`);
    }
  }
  function saveDrawer() {
    const target = original && !draft.original ? issue(draft.date) : draft;
    const added = save(target);
    if (added && target === draft) writeDraft(draft);
    if (!added) {
      setStatus(savedItem ? '이미 서랍에 있어요.' : '서랍이 가득 찼어요. 서랍에서 기록을 빼고 다시 저장해 주세요.');
      return;
    }
    const up = levelUpAt(items.length);
    setStatus(`내 서랍에 저장했어요. (${items.length + 1}장)`);
    if (up) {
      setCelebrate({
        label: '영수증 수집가',
        big: `Lv.${up}`,
        foot: up === 1 ? '첫 기록' : '승급',
        title: `수집가 Lv.${up} 달성!`,
        sub: up === 1 ? '첫 기록을 서랍에 넣었어요' : `서랍에 ${items.length + 1}장을 모았어요`,
      });
      if (soundOn) printerSound.fanfare();
    }
  }
  function printDate(date: string) {
    if (date === draft.date) {
      feedPaper();
      return;
    }
    if (location.hash.includes('date=')) history.replaceState(null, '', location.pathname + location.search);
    onDate();
    writeDraft(original ? issue(date) : { ...draft, date, createdAt: new Date().toISOString() });
    requestAnimationFrame(() => document.getElementById('receipt-machine')?.scrollIntoView({ block: 'nearest' }));
  }
  function pickDate(date: string) {
    onDate();
    writeDraft(original ? issue(date) : { ...draft, date, createdAt: new Date().toISOString() });
    finish();
  }

  function focusPrinter() {
    machine.current?.scrollIntoView({ block: 'start' });
    machine.current?.querySelector('input')?.focus({ preventScroll: true });
  }
  const issueDate = articles.status === 'ok' ? (articles.substitutedFor ?? draft.date) : draft.date;
  return (
    <div className={styles.press}>
      <InkFilter />
      <header className={styles.pressHeader}>
        <div className={styles.pressHome}>
          <Link href={`${MEMORY_PATHS.maker}#year=${draft.date}`} className={styles.pressBack}>
            <ArrowLeft size={19} />
            연표로
          </Link>
          <Link href="/" className={styles.brand}>
            <small>오늘의 기록, 내일의 아카이브</small>
            <b>
              <Newspaper /> 레트로 뉴스
            </b>
            <small>서울경제 타임머신</small>
          </Link>
        </div>
        <nav aria-label="신문 만들기">
          <button onClick={focusPrinter}>
            <i>1</i> 날짜 선택
          </button>
          <button aria-current={!savedItem ? 'step' : undefined} onClick={() => setTab('original')}>
            <i>2</i> 지면과 영수증
          </button>
          <button
            aria-current={savedItem ? 'step' : undefined}
            onClick={savedItem ? undefined : saveDrawer}
            disabled={!!savedItem}
          >
            <i>3</i> {savedItem ? '저장 완료' : '아카이브 저장'}
          </button>
        </nav>
        <Link className={styles.outline} href={MEMORY_PATHS.drawer}>
          <Archive /> 내 아카이브 보기
        </Link>
      </header>
      <div className={styles.spread} data-original={original || undefined}>
        <div className={styles.leftSheet}>
          <div className={archive.top}>
            <h2>
              {draft.date.replaceAll('-', '.')}　{original ? '서울경제 1면' : '나만의 특별판'}
            </h2>
            <div>
              {original ? (
                <button onClick={focusPrinter}>날짜 변경</button>
              ) : (
                <button onClick={() => setTab('original')}>원본 지면 보기</button>
              )}
              <button className={archive.make} onClick={() => (original && !draft.original ? setTab('mine') : edit())}>
                {!original ? '특별판 편집' : !draft.original ? '내 특별판 보기' : '내 사진으로 1면 만들기'}
              </button>
            </div>
          </div>
          {tab === 'mine' ? (
            <MemoryFrontPage
              date={draft.date}
              headline={headline}
              subline={subline}
              edit={() => edit()}
              focusDate={() => {
                machine.current?.scrollIntoView({ block: 'start' });
                machine.current?.querySelector('input')?.focus({ preventScroll: true });
              }}
              photo={draft.photo?.news ?? null}
              articles={articles}
              onOpenArticle={setOpened}
              onPickDate={pickDate}
            />
          ) : (
            <div className={archive.archive}>
              <ArchiveIssue date={draft.date} />
              <section className={archive.stories}>
                <div className={archive.recordTitle}>
                  <h2>서울경제 기사</h2>
                  <span>{issueDate === draft.date ? issueDate : '대체 지면 · ' + issueDate}</span>
                </div>
                <ArticlesTab date={issueDate} articles={articles} onOpen={setOpened} onPickDate={pickDate} />
              </section>
            </div>
          )}
        </div>
        <div className={archive.rail}>
          <div className={styles.stubPaper} data-phase={phase} ref={machine}>
            <div id="receipt-machine" className={styles.machine}>
              <div className={styles.machineTop}>
                <b>SEOUL ECONOMY</b>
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
          {original && (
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
              <button className={archive.make} onClick={() => edit()}>
                이날 내 사진과 사연 남기기
              </button>
            </section>
          )}
          {original && (
            <>
              <StreetPost date={draft.date} articles={articles} />
              <SnackShop />
            </>
          )}
        </div>
      </div>
      <footer className={styles.pressActions}>
        <button className={styles.outline} onClick={() => edit('new')}>
          <Undo2 /> 처음으로
        </button>
        {original ? (
          <a href={newspaperImageUrl(draft.date)} target="_blank" rel="noreferrer">
            지면 원본 열기 ↗
          </a>
        ) : (
          <>
            <span>결과를 공유해보세요!</span>
            <button disabled={!image.ready} onClick={() => void downloadPng('share')}>
              <Share2 /> 공유하기
            </button>
            <button disabled={!image.ready} onClick={() => void downloadPng('save')}>
              <Download /> 다운로드
            </button>
          </>
        )}
        <button onClick={() => void copyLink()}>
          <Link2 /> 링크 복사
        </button>
        <button onClick={() => window.print()} disabled={!rows}>
          <Printer /> 인쇄
        </button>
        {savedItem ? (
          <Link className={styles.storeButton} href={MEMORY_PATHS.drawer}>
            <Archive /> 저장한 기록 보기
          </Link>
        ) : (
          <button className={styles.storeButton} onClick={saveDrawer}>
            <Archive /> 아카이브에 저장하기
          </button>
        )}
      </footer>
      <p role="status" className={styles.actionStatus}>
        {status}
      </p>
      <div className={styles.extraLinks}>
        <Link href={MEMORY_PATHS.collections}>사람들의 컬렉션</Link>
        <button
          aria-pressed={soundOn}
          onClick={() => {
            setSoundOn(!soundOn);
            if (!soundOn) printerSound.unlock();
          }}
        >
          소리 {soundOn ? '켜짐' : '꺼짐'}
        </button>
      </div>
      <dialog ref={dialog} className={styles.editor} aria-label="나만의 1면 편집" onClose={() => setEditing(null)}>
        <button className={styles.closeEditor} aria-label="편집 닫기" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        {editing && (
          <MemoryMaker
            initial={editing === 'edit' ? (draft.original ? { ...draft, headline: '' } : draft) : undefined}
            done={() => {
              onEdit();
              finish();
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

function ArticlesTab({
  date,
  articles,
  onOpen,
  onPickDate,
}: {
  date: string;
  articles: ArticlesState;
  onOpen: (article: MemoryArticle) => void;
  onPickDate: (date: string) => void;
}) {
  const [y, m, d] = date.split('-').map(Number);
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
    <ul className={styles.articleList}>
      {articles.articles.map((article) => (
        <li key={article.id} className={styles.articleCard}>
          <h3>{article.title}</h3>
          <p className={styles.articleMeta}>
            {y}년 {m}월 {d}일 · {article.section}
          </p>
          <p>{article.summary}</p>
          <button type="button" className={styles.more} onClick={() => onOpen(article)}>
            기사 요지 보기 →
          </button>
          {article.href && (
            <>
              {' '}
              <a href={article.href} target="_blank" rel="noopener noreferrer">
                원문 보기 ↗
              </a>
            </>
          )}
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
