'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, PenLine, Plus, Send, Maximize2 } from 'lucide-react';
import { newspaperPreviewUrl, newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import type { Journey } from './data/journeys';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { JourneyDrawer, MineDrawer } from './MemoryCollections';
import { levelOf, untilNextLevel, type DrawerItem } from './lib/memoryModel';
import { useDrawer } from './lib/memoryStore';
import { useVaultNotes, type VaultNote } from './lib/vaultNotes';
import { memoryRootClass } from './memoryTheme';
import { Companions } from './Companions';
import { VaultNoteEditor } from './VaultNoteEditor';
import { VaultShareSheet } from './VaultShareSheet';
import styles from './memory.module.css';
import a from './myAlbum.module.css';

const koDay = (iso: string) => iso.replaceAll('-', '.');
const FIRST_YEAR = 1960;
const yearFrac = (iso: string) => Number(iso.slice(0, 4)) + (Number(iso.slice(5, 7)) - 1) / 12;

interface Row { id: string; date: string; original: boolean; item?: DrawerItem; note?: VaultNote; sample?: boolean }

/** 흐름을 보여 주기 위한 예시 앨범(저장되지 않는다). */
const SAMPLE: Row[] = [
  { id: 's1', date: '1960-08-01', original: true, sample: true, note: { line: '할아버지가 신문 창간호를 아직 간직하고 계세요.', people: ['할아버지'] } },
  { id: 's2', date: '1997-12-04', original: true, sample: true, note: { line: '아빠가 말없이 뉴스를 보던 겨울. 우리 집도 조용했다.', people: ['아빠', '엄마'] } },
  { id: 's3', date: '2002-05-31', original: true, sample: true, note: { line: '광화문 새벽 응원, 친구들과 목이 쉬도록.', people: ['지수', '민재', '하늘'] } },
  { id: 's3b', date: '2002-06-26', original: true, sample: true, note: { line: '8강전 다음 날, 회사 사람들과 치맥.', people: ['팀장님', '동기'] } },
  { id: 's4', date: '2013-08-01', original: true, sample: true, note: { line: '', people: [] } },
  { id: 's5', date: '2020-03-12', original: true, sample: true, note: { line: '마스크를 사러 줄 서던 날, 엄마와 둘이.', people: ['엄마'] } },
];

/** 내 보관함(마이페이지) — 어두운 화면에서 연도 시간축을 따라 내 지면과 기억을 넘겨 본다. */
export function MyAlbum() {
  const { items, remove } = useDrawer();
  const { notes, setNote } = useVaultNotes();
  const today = useBirthdayToday();
  const [sample, setSample] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  const [zoom, setZoom] = useState<{ kind: 'vault'; index: number } | { kind: 'mine'; item: DrawerItem } | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [sharing, setSharing] = useState(false);
  const modal = !!(zoom || editing || sharing);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      setSample(location.hash === '#sample');
      setSelectedId(new URLSearchParams(location.hash.slice(1)).get('issue'));
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const rows = useMemo<Row[]>(() => (sample && items.length === 0
    ? SAMPLE
    : [...items].sort((x, y) => x.date.localeCompare(y.date) || x.savedAt.localeCompare(y.savedAt)).map(item => ({ id: item.id, date: item.date, original: !!item.original, item, note: notes[item.id] }))), [sample, items, notes]);
  const latest = rows.reduce((best, row, i) =>
    (row.item?.savedAt ?? '') > (rows[best].item?.savedAt ?? '') ? i : best, 0);
  const selected = rows.findIndex(row => row.id === selectedId);
  const at = selected < 0 ? latest : selected;
  const setSel = useCallback((index: number) => setSelectedId(rows[index]?.id ?? null), [rows]);
  useEffect(() => {
    const list = strip.current;
    const thumb = list?.children[at] as HTMLElement | undefined;
    if (!list || !thumb || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = thumb.offsetLeft - (list.clientWidth - thumb.offsetWidth) / 2;
  }, [at, rows.length]);
  const cur = rows[at];
  const vaultJourney = useMemo<Journey>(() => ({ id: 'my-vault', title: '내 보관함', cover: '', days: rows.filter(row => row.original).map(row => row.date) }), [rows]);
  const people = useMemo(() => {
    const map = new Map<string, Row[]>();
    rows.forEach(row => row.note?.people.forEach(name => map.set(name, [...(map.get(name) ?? []), row])));
    return [...map.entries()].sort((x, y) => y[1].length - x[1].length);
  }, [rows]);
  const level = levelOf(items.length);
  const next = untilNextLevel(items.length);
  const lastYear = Math.max(Number(today.slice(0, 4)), ...rows.map(row => Number(row.date.slice(0, 4))));
  const span = lastYear + 1 - FIRST_YEAR;

  const move = useCallback((delta: number) => setSel(Math.min(rows.length - 1, Math.max(0, at + delta))), [at, rows.length, setSel]);
  useEffect(() => {
    if (modal || !rows.length) return;
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rows.length, modal, move]);

  const pickYear = (clientX: number) => {
    const box = bar.current?.getBoundingClientRect();
    if (!box || rows.length === 0) return;
    const year = FIRST_YEAR + Math.min(1, Math.max(0, (clientX - box.left) / box.width)) * span;
    let best = 0;
    rows.forEach((row, i) => { if (Math.abs(yearFrac(row.date) - year) < Math.abs(yearFrac(rows[best].date) - year)) best = i; });
    setSel(best);
  };
  const open = (row: Row) => {
    if (row.original) setZoom({ kind: 'vault', index: vaultJourney.days.indexOf(row.date) });
    else if (row.item) setZoom({ kind: 'mine', item: row.item });
  };
  const closeZoom = useCallback(() => setZoom(null), []);
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeShare = useCallback(() => setSharing(false), []);

  return <div className={a.root} data-single={rows.length === 1 || undefined}>
    <header className={a.head}>
      <Link href="/timemachine" className={a.brand}><ArrowLeft size={17} />서울경제 <small>타임머신</small></Link>
      <nav>
        <Link href={MEMORY_PATHS.collections}>컬렉션</Link>
        <Link href={MEMORY_PATHS.drawer} aria-current="page">내 보관함</Link>
      </nav>
    </header>

    <section className={a.profile}>
      <span key={level} className={`${styles.wax} ${a.seal}`} aria-label={level ? `수집가 Lv.${level}` : '아직 인장 없음'}>{level ? `Lv.${level}` : '—'}</span>
      <div>
        <h1>내 기억 <strong>{rows.length}</strong>장</h1>
        <p>
          {people[0] ? <>가장 많이 함께한 사람 <b>{people[0][0]}</b> · </> : null}
          {sample && items.length === 0 ? '예시 앨범을 보고 있어요' : next !== null ? <>Lv.{level + 1}까지 <b>{next}장</b></> : '최고 레벨이에요'}
        </p>
      </div>
      <div className={a.tools}>
        <Link href="/timemachine" className={a.add}><Plus size={15} /> 새 지면 담기</Link>
        {rows.length > 0 && <button type="button" className={a.share} onClick={() => setSharing(true)}><Send size={14} /> 앨범 건네기</button>}
      </div>
    </section>

    {sample && items.length === 0 && <p className={a.sampleBar}>예시 앨범이에요. 내가 담은 지면이 아니라 흐름을 보여 드리기 위한 화면이에요. <Link href={MEMORY_PATHS.drawer}>닫기</Link></p>}

    {rows.length === 0 && <div className={a.empty}>
      <p>아직 담은 지면이 없어요</p>
      <small>연도 다이얼에서 마음에 드는 지면을 찾아 &lsquo;담기&rsquo;를 누르고, 그날의 기억을 한 줄 남겨 보세요.</small>
      <div><Link href="/timemachine" className={a.primary}>다이얼로 가기</Link><Link href={`${MEMORY_PATHS.drawer}#sample`} className={a.soft}>예시 앨범 미리보기</Link></div>
    </div>}

    {rows.length > 0 && <>
      <div className={a.scrub} ref={bar}
        onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); pickYear(event.clientX); }}
        onPointerMove={event => { if (event.buttons) pickYear(event.clientX); }}>
        <div className={a.rail} />
        {Array.from({ length: span }, (_, i) => <i key={i} className={a.tick} data-major={i % 5 === 0} style={{ left: `${(i / span) * 100}%` }} />)}
        {rows.map((row, i) => <i key={row.id} className={i === at ? `${a.dot} ${a.dotOn}` : a.dot} style={{ left: `${((yearFrac(row.date) - FIRST_YEAR) / span) * 100}%` }} />)}
        {[FIRST_YEAR, 1980, 2000, 2020].filter(y => y < FIRST_YEAR + span).map(y => <em key={y} style={{ left: `${((y - FIRST_YEAR) / span) * 100}%` }}>{y}</em>)}
      </div>

      <div className={a.stage}
        onPointerDown={event => { drag.current = { x: event.clientX, moved: false }; }}
        onPointerMove={event => { if (drag.current && Math.abs(event.clientX - drag.current.x) > 10) drag.current.moved = true; }}
        onPointerUp={event => { const d = drag.current; drag.current = null; if (d && Math.abs(event.clientX - d.x) > 60) move(event.clientX < d.x ? 1 : -1); }}
        onWheel={event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && Math.abs(event.deltaX) > 30) move(event.deltaX > 0 ? 1 : -1); }}>
        {rows.map((row, i) => {
          const o = i - at;
          if (Math.abs(o) > 2) return null;
          const near = Math.abs(o);
          return <button key={row.id} type="button" className={near === 0 ? `${a.paper} ${a.center}` : a.paper}
            style={{ '--o': o, '--a': near } as React.CSSProperties}
            aria-label={`${koDay(row.date)} ${near === 0 ? '크게 보기' : '지면으로 넘기기'}`}
            tabIndex={near === 0 ? 0 : -1}
            onClick={() => { if (drag.current?.moved) return; if (near === 0) open(row); else setSel(i); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={row.note?.photo && near === 0 ? row.note.photo : newspaperPreviewUrl(row.date)} alt={near === 0 ? `${koDay(row.date)} 서울경제 1면` : ''} draggable={false}
              onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />
            <i className={a.grain} aria-hidden="true" />
          </button>;
        })}
        <button type="button" className={`${a.arrow} ${a.prev}`} aria-label="이전 기억" disabled={at === 0} onClick={() => move(-1)}><ChevronLeft /></button>
        <button type="button" className={`${a.arrow} ${a.nextBtn}`} aria-label="다음 기억" disabled={at >= rows.length - 1} onClick={() => move(1)}><ChevronRight /></button>
      </div>

      {cur && <div className={a.info}>
        <div className={a.when}>{koDay(cur.date)}<small>{at + 1} / {rows.length}{cur.sample ? ' · 예시' : ''}</small></div>
        <p className={cur.note?.line ? a.line : `${a.line} ${a.lineEmpty}`}>{cur.note?.line || '이날, 당신은 어떤 하루를 보냈나요?'}</p>
        {cur.note && cur.note.people.length > 0 && <div className={a.who}><Companions names={cur.note.people} size={32} /></div>}
        <div className={a.acts}>
          {!cur.sample && <button type="button" className={a.primary} onClick={() => setEditing(cur)}><PenLine size={14} /> {cur.note ? '기억 고치기' : '기억 남기기'}</button>}
          <button type="button" onClick={() => open(cur)}><Maximize2 size={14} /> 크게 보기</button>
        </div>
      </div>}

      <ul ref={strip} className={a.strip}>
        {rows.map((row, i) => <li key={row.id}>
          <button type="button" aria-current={i === at} className={i === at ? a.on : undefined} aria-label={`${koDay(row.date)} 선택`} onClick={() => setSel(i)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={newspaperThumbUrl(row.date)} alt="" loading="lazy" draggable={false} onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />
          </button>
        </li>)}
      </ul>
    </>}

    <div className={memoryRootClass} style={{ background: 'transparent', minHeight: 0 }}>
      {zoom?.kind === 'vault' && <JourneyDrawer vault startIndex={zoom.index} journey={vaultJourney} onClose={closeZoom} />}
      {zoom?.kind === 'mine' && <MineDrawer item={zoom.item} level={level} onClose={closeZoom} onRemove={() => { remove(zoom.item.id); closeZoom(); }} />}
      {editing && <VaultNoteEditor date={editing.date} note={editing.note} onSave={note => setNote(editing.id, note)} onClose={closeEdit} />}
      {sharing && <VaultShareSheet dates={rows.map(row => row.date)} onClose={closeShare} />}
    </div>
  </div>;
}
