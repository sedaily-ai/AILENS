'use client';

import { useEffect, useRef, useState } from 'react';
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
import { MemoryFrontPage } from './MemoryFrontPage';
import { StoryCanvas, type SheetData } from './StoryCanvas';
import { FrontLayer, ReceiptLayer } from './TemplateLayers';
import { TemplateStage } from './TemplateStage';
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
const PRINTED_KEY = 'lens-memory-printed';

/** 결과 화면(스펙 3.2). 입력 화면이 넘긴 초안이 없으면(직접 들어옴·탭을 닫은 뒤) 입력 화면으로 안내한다. */
export function MemoryResult() {
  const draft = useDraft();
  if (draft === undefined) return <p className={styles.sectionSub} role="status">1면을 펼치는 중이에요.</p>;
  if (draft === null) {
    return <div className={styles.emptyResult}>
      <p>아직 만든 1면이 없어요.</p>
      <Link className={styles.action} data-primary href={MEMORY_PATHS.maker}>나만의 1면 만들기</Link>
    </div>;
  }
  return <ResultBody draft={draft} />;
}

function ResultBody({ draft }: { draft: MemoryDraft }) {
  const { items, save } = useDrawer();
  const [soundOn, setSoundOn] = useSoundOn();
  const [tab, setTab] = useState<'mine' | 'articles'>('mine');
  const [rows, setRows] = useState<IndicatorRow[] | null>(null);
  const [articles, setArticles] = useState<ArticlesState>({ status: 'loading' });
  const [opened, setOpened] = useState<MemoryArticle | null>(null);
  const [celebrate, setCelebrate] = useState<CelebrationContent | null>(null);
  const [status, setStatus] = useState('');
  const [fresh, setFresh] = useState(false);
  const timers = useRef<number[]>([]);

  const serial = serialOf(draft.date, draft.createdAt);
  const savedItem = items.find(item => item.serial === serial) ?? null;
  const level = savedItem ? levelOf(items.length) : Math.max(1, levelOf(items.length + 1));
  const headline = headlineOf(draft.headline);
  const subline = draft.story.trim().split('\n')[0]?.slice(0, 30) || undefined;

  // 날짜가 바뀔 때마다 그날의 지표(연도 파일)와 기사 3건을 받는다. 같은 날짜로 돌아오면 이전 결과를 쓰지 않도록 취소 표시를 둔다.
  useEffect(() => {
    let cancelled = false;
    void loadYearFile(Number(draft.date.slice(0, 4))).then(file => { if (!cancelled) setRows(indicatorRows(draft.date, file)); });
    void loadDayArticles(draft.date).then(state => { if (!cancelled) setArticles(state); });
    return () => { cancelled = true; setRows(null); setArticles({ status: 'loading' }); };
  }, [draft.date]);

  // 이 결과를 처음 볼 때만 영수증이 뽑혀 나온다(새로고침하면 그대로 보여 준다). 지표가 도착하면 시작한다.
  const started = useRef(false);
  useEffect(() => {
    if (rows === null || started.current) return;
    started.current = true;
    let already = false;
    try { already = window.sessionStorage.getItem(PRINTED_KEY) === serial; window.sessionStorage.setItem(PRINTED_KEY, serial); } catch { /* 기억하지 못하면 한 번 더 뽑힐 뿐이다. */ }
    if (already) return;
    // 지금 모션을 줄인 설정이면 영수증은 바로 나타난다.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setFresh(!reduced);
    if (!soundOn) return;
    const feed = reduced ? 0 : FEED_MS;
    printerSound.unlock();
    if (feed) printerSound.feed(feed, FEED_STEPS);
    timers.current.push(
      window.setTimeout(() => printerSound.tear(), feed),
      window.setTimeout(() => printerSound.ding(), feed + 140),
      window.setTimeout(() => printerSound.stamp(), feed + 420),
    );
  }, [rows, serial, soundOn]);
  useEffect(() => () => { timers.current.forEach(window.clearTimeout); printerSound.motorOff(); }, []);

  // 9:16 PNG는 미리 만들어 둔다 — 공유 창은 버튼을 누른 순간에 열어야 한다. 화면 밖에 원본 크기로 올린 스토리 캔버스를
  // html-to-image로 찍고(스펙 §2.5), 실패하면(iOS Safari 등) Canvas 2D로 직접 그려 내려간다.
  const storyNode = useRef<HTMLDivElement>(null);
  const sheet: SheetData = {
    date: draft.date, headline, serial, createdAt: draft.createdAt, visibility: draft.visibility, level, preview: !savedItem,
    newsPhoto: draft.photo?.news ?? null, receiptPhoto: draft.photo?.receipt ?? null, articles, rows,
  };
  const exportReady = rows !== null && articles.status !== 'loading';
  const image = useRenderedBlob(exportReady ? `${serial}-${level}-${savedItem ? 's' : 'p'}-${rows.length}-${articles.status}` : null, async () => {
    if (storyNode.current) {
      try { return await nodeToBlob(storyNode.current, 1080, 1920); } catch { /* 아래 Canvas 2D로 */ }
    }
    await loadImageFonts(`서울경제 나만의 특별판 ${headline} 영수증 수집가`);
    const canvas = document.createElement('canvas');
    await drawMemoryImage(canvas, {
      date: draft.date, headline, subline, serial, createdAt: draft.createdAt, visibility: draft.visibility, level, preview: !savedItem,
      newsPhoto: draft.photo?.news ?? null, receiptPhoto: draft.photo?.receipt ?? null,
      articles: articles.status === 'ok' ? articles.articles : [], rows: rows ?? [],
    });
    return canvasBlob(canvas);
  });

  async function downloadPng() {
    if (!image.blob.current) { setStatus('이미지를 만드는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
    const done = await deliverImage(image.blob.current, `lens-timemachine-${serial}.png`, 'share', { title: '서울경제 타임머신', text: `${headline} · 서울경제 타임머신`, url: `${SITE_URL}${MEMORY_PATHS.maker}` });
    setStatus(done === 'shared' ? '공유했어요.' : done === 'saved' ? '9:16 이미지로 저장했어요.' : '');
  }
  async function copyLink() {
    // 서버가 없어 1면·사진·사연은 링크에 담지 못한다. 같은 날짜로 만들어 볼 수 있는 링크만 복사한다.
    const link = `${SITE_URL}${MEMORY_PATHS.maker}#date=${draft.date}`;
    try { await navigator.clipboard.writeText(link); setStatus('이 날짜로 만들어 볼 수 있는 링크를 복사했어요. 사진과 사연은 담기지 않아요.'); }
    catch { setStatus(`복사하지 못했어요. 직접 복사해 주세요: ${link}`); }
  }
  function saveDrawer() {
    const added = save(draft);
    if (!added) { setStatus(savedItem ? '이미 서랍에 있어요.' : '서랍이 가득 찼어요. 서랍에서 기록을 빼고 다시 저장해 주세요.'); return; }
    const up = levelUpAt(items.length);
    setStatus(`내 서랍에 저장했어요. (${items.length + 1}장)`);
    if (up) {
      setCelebrate({ label: '영수증 수집가', big: `Lv.${up}`, foot: up === 1 ? '첫 기록' : '승급', title: `수집가 Lv.${up} 달성!`, sub: up === 1 ? '첫 기록을 서랍에 넣었어요' : `서랍에 ${items.length + 1}장을 모았어요` });
      if (soundOn) printerSound.fanfare();
    }
  }
  function pickDate(date: string) {
    writeDraft({ ...draft, date, createdAt: new Date().toISOString() });
    started.current = false;
    setFresh(false);
  }

  return <div>
    <InkFilter />
    <Link className={styles.back} href={MEMORY_PATHS.maker}>← 처음으로</Link>
    <div className={styles.tabs} role="tablist" aria-label="결과 보기">
      <button type="button" role="tab" id="tab-mine" aria-selected={tab === 'mine'} aria-controls="panel-main" className={styles.tab} onClick={() => setTab('mine')}>나만의 1면 + 영수증</button>
      <button type="button" role="tab" id="tab-articles" aria-selected={tab === 'articles'} aria-controls="panel-main" className={styles.tab} onClick={() => setTab('articles')}>그날의 실제 서울경제 기사 3건</button>
    </div>
    <div className={styles.panel} id="panel-main" role="tabpanel" aria-labelledby={tab === 'mine' ? 'tab-mine' : 'tab-articles'}>
      {tab === 'mine' ? <>
        {/* 넓은 화면 — 빈 템플릿 한 장 위에 1면과 영수증을 얹는다(스펙 §2.5). */}
        <div className={styles.desktopOnly}>
          <TemplateStage region="both">
            <FrontLayer date={draft.date} headline={headline} photo={draft.photo?.news ?? null} articles={articles} onOpenArticle={setOpened} />
            <ReceiptLayer date={draft.date} serial={serial} createdAt={draft.createdAt} visibility={draft.visibility} photo={draft.photo?.receipt ?? null}
              rows={rows} level={level} preview={!savedItem} printing={fresh} />
          </TemplateStage>
        </div>
        {/* 좁은 화면 — 1면 → 영수증 세로 배치(스펙 §7). 글자가 작아지지 않게 템플릿을 줄이지 않고 반응형 컴포넌트를 쓴다. */}
        <div className={styles.mobileOnly}>
          <div className={styles.result}>
          <MemoryFrontPage date={draft.date} headline={headline} subline={subline} photo={draft.photo?.news ?? null} articles={articles} onOpenArticle={setOpened} onPickDate={pickDate} />
          <div className={styles.receiptColumn}>
            <div className={styles.slit} aria-hidden="true" />
            <div className={styles.receiptClip}>
              {rows === null
                ? <p className={styles.skeleton} role="status">영수증을 준비하고 있어요.</p>
                : <MemoryReceipt date={draft.date} serial={serial} createdAt={draft.createdAt} visibility={draft.visibility} photo={draft.photo?.receipt ?? null} rows={rows} level={level} preview={!savedItem} printing={fresh} />}
            </div>
          </div>
          </div>
        </div>
        <div className={styles.soundRow}>
          <button type="button" className={styles.soundToggle} aria-pressed={soundOn} onClick={() => { setSoundOn(!soundOn); if (!soundOn) printerSound.unlock(); }}>소리 {soundOn ? '켜짐' : '꺼짐'}</button>
        </div>
      </> : <ArticlesTab date={draft.date} articles={articles} onOpen={setOpened} onPickDate={pickDate} />}
    </div>

    <div className={styles.actions}>
      <button type="button" className={styles.action} data-primary onClick={() => void downloadPng()} disabled={!image.ready}>9:16 인스타 스토리용 PNG 저장</button>
      <button type="button" className={styles.action} onClick={() => void copyLink()}>링크 복사</button>
      {savedItem
        ? <Link className={styles.action} href={MEMORY_PATHS.drawer}>저장됨 · 내 서랍 보기</Link>
        : <button type="button" className={styles.action} onClick={saveDrawer}>내 서랍에 저장</button>}
      <button type="button" className={styles.action} onClick={() => window.print()} disabled={rows === null}>종이로 인쇄</button>
      <p className={styles.actionStatus} role="status">{status}</p>
    </div>

    {exportReady && <div className={styles.offscreen} aria-hidden="true"><StoryCanvas data={sheet} nodeRef={storyNode} /></div>}
    {rows && <PrintSheet draft={draft} serial={serial} rows={rows} level={level} preview={!savedItem} />}
    {opened && <ArticleModal article={opened} date={draft.date} onClose={() => setOpened(null)} />}
    {celebrate && <StampCelebration content={celebrate} onClose={() => setCelebrate(null)} />}
  </div>;
}

function ArticlesTab({ date, articles, onOpen, onPickDate }: { date: string; articles: ArticlesState; onOpen: (article: MemoryArticle) => void; onPickDate: (date: string) => void }) {
  const [y, m, d] = date.split('-').map(Number);
  if (articles.status === 'loading') return <p className={styles.skeleton} role="status">그날 서울경제 기사를 찾고 있어요.</p>;
  if (articles.status === 'error') return <p className={styles.frontNotice} role="status">그날 기사를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>;
  if (articles.status === 'empty') {
    return <div className={styles.frontNotice} role="status">
      <p>그날 지면 아카이브가 비어 있어요.</p>
      {articles.suggestions.length > 0 && <div className={styles.chips}>
        {articles.suggestions.map(day => <button key={day} type="button" className={styles.chip} onClick={() => onPickDate(day)}>{day.replaceAll('-', '.')} 보기</button>)}
      </div>}
    </div>;
  }
  return <ul className={styles.articleList}>
    {articles.articles.map(article => <li key={article.id} className={styles.articleCard}>
      <h3>{article.title}</h3>
      <p className={styles.articleMeta}>{y}년 {m}월 {d}일 · {article.section}</p>
      <p>{article.summary}</p>
      <button type="button" className={styles.more} onClick={() => onOpen(article)}>기사 전문 보기 →</button>
      {article.href && <> <a href={article.href} target="_blank" rel="noopener noreferrer">서울경제 기사 보기 →</a></>}
    </li>)}
  </ul>;
}

/** 종이 인쇄용 영수증 — 화면에는 보이지 않고 인쇄할 때만 나온다. 페이지 나머지를 빼려면 body 바로 아래에 있어야 해서 포털로 옮긴다. */
function PrintSheet({ draft, serial, rows, level, preview }: { draft: MemoryDraft; serial: string; rows: IndicatorRow[]; level: number; preview: boolean }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div data-receipt-print className={`${styles.root} ${styles.printOnly}`} aria-hidden="true">
      <style>{'@media print { body > *:not([data-receipt-print]) { display: none !important; } html, body { background: #fff !important; } @page { size: auto; margin: 12mm; } }'}</style>
      <MemoryReceipt date={draft.date} serial={serial} createdAt={draft.createdAt} visibility={draft.visibility} photo={draft.photo?.receipt ?? null} rows={rows} level={level} preview={preview} />
    </div>,
    document.body,
  );
}
