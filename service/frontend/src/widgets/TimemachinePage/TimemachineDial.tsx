'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronDown, Pause, Play, ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Plus, Hand, ZoomIn, X } from 'lucide-react';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { newspaperPreviewUrl, newspaperPreviewSrcSet, newspaperImageUrl, newspaperThumbUrl, newspaperLargeUrl } from '@/features/news-feed/components/birthday/lib/birthdayNewspaper';
import { useBirthdayToday } from '@/features/news-feed/components/birthday/lib/useBirthdayToday';
import { CurationShelf, MyVaultPreview, memoryRootClass, useDrawer } from '@/features/news-feed';
import { issues as curated } from './TimemachinePage';
import { DIAL_YEAR_DATES } from './dialYears';
import { frontArticleHref } from '@/features/news-feed/components/birthday/lib/birthdayFrontPage';
import { sources, archiveYears, sceneImage } from '@/features/news-feed/components/memory/data/dialStories';
import { DateReels, InkIcon } from './InkControls';
import { drawDate, scrollTarget } from '@/features/news-feed/components/memory/data/paperCalendar';
import { RelatedEditions } from '@/features/news-feed/components/memory/RelatedEditions';
import { PageTurn } from './PageTurn';
import s from './Dial.module.css';
import controls from './DialControls.module.css';

/** 다이얼 카드 목록 — 해마다 한 장. 큐레이션된 해(창간·월드컵 등)는 그 날짜와 이름을 쓰고, 나머지는 대표 지면(보통 8월 1일). */
const issues: readonly (readonly [string, string, string])[] = DIAL_YEAR_DATES.map(([year, rep]) => {
  const scene = sources.get(year);
  if (!scene) return [rep, '', '서울경제 1면'] as const;
  const tag = archiveYears.has(year) ? (scene.articleId ? '기사' : '지면') : scene.source;
  return [scene.date, tag, scene.title] as const;
});
/** 배경 시대 사진 — 그 해 사진이 없으면 그 해 이전의 가장 가까운 큐레이션 연도를 쓴다. */
const eraYears = curated.map(([day]) => Number(day.slice(0, 4)));
const eraOf = (year: number) => [...eraYears].reverse().find((y) => y <= year) ?? eraYears[0];

// 발행 지면이 없는 해를 제외한 실제 슬라이더 위치에 연도를 표시한다.
const milestones = issues.flatMap(([day], i) =>
  [1960, 1970, 1988, 1997, 2002, 2009, 2018].includes(Number(day.slice(0, 4))) || i === issues.length - 1 ? [i] : [],
);

const issueLink = (date: string) => '/timemachine/result#date=' + date;
const WHEEL_STEP = 40; // 트랙패드 좌우 스와이프가 이만큼 쌓이면 한 장 넘김
const WHEEL_COOLDOWN = 280; // ms — 관성 스크롤이 여러 장을 넘기지 않게 한다
const DRAG_STEP = 50; // px
const FIRST_DAY = '1960-08-01';
// 다이얼 지면 카드는 최대 425px 폭(--w)이라 1024px 썸네일은 2.4배 과했다. 768px(deviceSizes 값)이면 가장 큰 카드에서도 약 1.8배라 지면 글자를 읽기에 충분하고, 첫 화면 지면 3장의 전송량이 약 1.1MB에서 약 0.6MB로 줄어든다.
const DIAL_PAPER_WIDTH = 768;
// 카드 폭은 .dial의 --w와 맞춘다. 작은 화면에서 옆 지면은 낮은 우선순위로 받는다.
const DIAL_PAPER_SIZES = '(max-width: 720px) min(52vw, 25svh, 245px), (max-height: 1250px) 34svh, 425px';
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => y.toString().padStart(4, '0') + '-' + pad(m) + '-' + pad(d);
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** 날짜에 하루·한 달을 더한다. */
function shiftDay(iso: string, days: number, months: number) {
  const [y, m, d] = iso.split('-').map(Number);
  if (months) {
    const t = m - 1 + months;
    const ny = y + Math.floor(t / 12);
    const nm = ((t % 12) + 12) % 12 + 1;
    return toIso(ny, nm, Math.min(d, daysIn(ny, nm)));
  }
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
/** 지면 이미지가 있는지 확인한다(카드가 쓰는 같은 축소본 주소를 불러 본다). */
const hasPaper = (day: string) =>
  new Promise<boolean>((resolve) => {
    const probe = new Image();
    probe.onload = () => resolve(true);
    probe.onerror = () => resolve(false);
    probe.src = newspaperThumbUrl(day);
  });

/** 카드 뽑기처럼 좌우로 넘기는 연도 다이얼. ←/→ 키, 트랙패드 좌우 스와이프, 드래그, 버튼 모두 같은 go()로 모인다. */
export function TimemachineDial() {
  const mobileFolder = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const [draftDay, setDraftDay] = useState('');
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [reel, setReel] = useState<string | null>(null);
  const drawing = reel !== null;
  const [picked, setPicked] = useState(false);
  const [exact, setExact] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  // 각 지면 카드가 실제로 받은 이미지 주소(currentSrc) — 페이지 넘김 연출이 같은 파일을 다시 받지 않게 쓴다.
  const [loadedSrc, setLoadedSrc] = useState<Record<string, string>>({});
  const applyId = useRef(0);
  const typing = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const vault = useRef<HTMLSpanElement>(null);
  const zoomVault = useRef<HTMLSpanElement>(null);
  const zoomPaper = useRef<HTMLImageElement>(null);
  const flight = useRef<Animation | null>(null);
  const [landing, setLanding] = useState<string | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [still, setStill] = useState(false);
  useEffect(() => () => flight.current?.cancel(), []);
  const [zoom, setZoom] = useState(false);
  const [full, setFull] = useState(false);
  const { items, save, remove } = useDrawer();
  // 보관함 = 내 서랍 중 '지면 그대로' 담은 것. 같은 날짜는 한 장만 둔다.
  const mine = items.filter((item) => item.original);
  const shown0 = exact ?? issues[index][0];
  const savedItem = mine.find((item) => item.date === shown0);
  const stage = useRef<HTMLDivElement>(null);
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const today = useBirthdayToday();
  const last = issues.length - 1;
  const drawingRef = useRef(false);
  const [dialDate, dialTag, dialTitle] = issues[index];
  const date = exact ?? dialDate;
  const year = Number(date.slice(0, 4));
  const annual = year !== 1960 && sources.has(year);
  const source = sources.get(year);
  const sourceDialog = useRef<HTMLDialogElement>(null);
  const articleUrl = source?.articleId ? frontArticleHref({ news_id: source.articleId, original_link: '' }) : null;
  const era = annual ? year : eraOf(year);
  const print = annual || era === 1960;
  const artwork = `url(${sceneImage(era)})`;
  const markReady = useCallback((day: string, src?: string) => {
    setLoaded(prev => prev[day] ? prev : { ...prev, [day]: true });
    if (src) setLoadedSrc(prev => prev[day] === src ? prev : { ...prev, [day]: src });
  }, []);
  // 가운데 지면 날짜가 바뀌면, 직전 지면이 이미 불러와져 있을 때 그 지면이 말려 넘어가는 연출을 건다.
  const [prevDate, setPrevDate] = useState(date);
  const [turn, setTurn] = useState<{ from: string; dir: 1 | -1; key: number } | null>(null);
  if (prevDate !== date) {
    setPrevDate(date);
    setTurn(loaded[prevDate] && !still ? { from: prevDate, dir: date > prevDate ? 1 : -1, key: (turn?.key ?? 0) + 1 } : null);
  }
  const endTurn = useCallback(() => setTurn(null), []);
  const tag = exact ? '' : dialTag;
  const title = exact ? Number(date.slice(5, 7)) + '월 ' + Number(date.slice(8, 10)) + '일 지면' : dialTitle;

  const go = useCallback(
    (delta: number) => {
      if (drawingRef.current) return;
      applyId.current++;
      if (typing.current) window.clearTimeout(typing.current);
      setPicked(false);
      setValue(null);
      setError(false);
      setExact(null);
      setNotice('');
      setIndex((i) => {
        const next = Math.min(last, Math.max(0, i + delta));
        if (next !== i) history.replaceState(history.state, '', '#year=' + issues[next][0]);
        return next;
      });
    },
    [last],
  );

  // 결과 화면에서 돌아오면 연도 카드 사이의 날짜도 그대로 복원한다.
  useEffect(() => {
    function restore() {
      if (location.hash === '#find') {
        if (sheet.current?.parentElement?.offsetWidth) {
          setDraftDay(issues[0][0]);
          sheet.current?.showModal();
        } else {
          fields.current[0]?.focus();
        }
        history.replaceState(history.state, '', location.pathname);
        return;
      }
      const params = new URLSearchParams(location.hash.slice(1));
      const legacy = params.get('date');
      if (legacy && parseDate(legacy)) {
        location.replace(issueLink(legacy));
        return;
      }
      const year = params.get('year');
      if (!year || !parseDate(year)) return;
      const distance = (day: string) => Math.abs(Date.parse(day) - Date.parse(year));
      const near = issues.reduce((best, [day], i) => (distance(day) < distance(issues[best][0]) ? i : best), 0);
      setIndex(near);
      setExact(year >= FIRST_DAY && issues[near][0] !== year ? year : null);
    }
    restore();
    window.addEventListener('hashchange', restore);
    const pending = timers.current;
    return () => {
      window.removeEventListener('hashchange', restore);
      pending.forEach((t) => clearTimeout(t));
      if (typing.current) clearTimeout(typing.current);
    };
  }, []);

  /** 담기/빼기 — 담으면 카드 사본이 보관함으로 날아간다(모션 줄이기면 생략). */
  function toggleSave() {
    if (drawingRef.current) return;
    const day = exact ?? issues[index][0];
    const found = mine.find((item) => item.date === day);
    flight.current?.cancel();
    setLanding(null);
    if (found) {
      remove(found.id);
      setFull(false);
      return;
    }
    const added = save({
      date: day,
      original: true,
      headline: '서울경제 지면 · ' + day,
      story: '',
      visibility: 'private',
      createdAt: new Date().toISOString(),
      photo: null,
    });
    if (!added) {
      setFull(true);
      return;
    }
    setFull(false);
    const source = zoom ? zoomPaper.current : stage.current?.querySelector<HTMLImageElement>('[data-center] img');
    const folder = mobileFolder.current;
    const target = zoom ? zoomVault.current : folder?.offsetWidth ? folder : vault.current;
    if (!source || !target || still || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    if (!from.width || !to.width || to.bottom < 0) return;
    // 낮은 화면에서는 담는 동안 보관함까지 필요한 거리만 따라 내려간다.
    const pocketBottom = target.parentElement?.getBoundingClientRect().bottom ?? to.bottom;
    const reveal = zoom ? 0 : Math.max(0, pocketBottom + 12 - window.innerHeight);
    if (reveal) window.scrollBy({ top: reveal, behavior: 'smooth' });
    const el = document.createElement('img');
    el.src = source.currentSrc || source.src;
    el.alt = '';
    el.className = s.flyingPaper;
    Object.assign(el.style, {
      left: from.left + 'px', top: from.top + 'px',
      width: from.width + 'px', height: from.height + 'px',
    });
    document.body.appendChild(el);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2) - reveal;
    const scale = to.width / from.width;
    setLanding(added.id);
    const fly = el.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: `translate(${dx * .43}px,${dy * .38 - 54}px) scale(${(1 + scale) / 2}) rotate(-9deg)`, offset: .48 },
      { transform: `translate(${dx}px,${dy}px) scale(${scale}) rotate(4deg)` },
    ], { duration: 690, easing: 'cubic-bezier(.38,.04,.27,1)' });
    flight.current = fly;
    fly.onfinish = fly.oncancel = () => {
      el.remove();
      if (flight.current === fly) {
        flight.current = null;
        setLanding(null);
      }
    };
  }

  function paperStack(inZoom = false) {
    const stack = mine.slice(0, 6);
    return (
      <Link href="/timemachine/my" className={s.pocket} aria-label={`내 보관함, 지면 ${mine.length}장 보기`}>
        <span className={s.bundle} ref={inZoom ? zoomVault : vault} aria-hidden="true">
          {stack.map((item, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={item.id} src={newspaperThumbUrl(item.date)} alt="" draggable={false}
              style={{
                '--spread': (stack.length - 1) / 2 - i, '--tilt': [4, -6, 10, -13, 16, -18][i] + 'deg',
                zIndex: 6 - i, visibility: landing === item.id ? 'hidden' : 'visible',
              } as CSSProperties}
              onError={e => {
                const img = e.currentTarget;
                if (img.getAttribute('src') !== newspaperImageUrl(item.date)) img.src = newspaperImageUrl(item.date);
              }} />
          ))}
        </span>
        <span className={s.pocketLabel}>내 보관함 <b aria-live="polite">{mine.length}</b></span>
      </Link>
    );
  }

  // 크게 보기가 열려 있을 때 Esc 로 닫는다.
  useEffect(() => {
    if (!zoom) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setZoom(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);
  useEffect(() => {
    if (!zoom) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [zoom]);

  /** 날짜로 바로 이동한다. 그날 지면이 없으면 가장 가까운 발행일(앞뒤 7일)로 옮기고 알린다. */
  const applyDate = useCallback(
    async (target: string, dir = 0) => {
      if (drawingRef.current) return null;
      const id = ++applyId.current;
      const show = (day: string, message: string) => {
        const near = issues.reduce((best, [d], i) => (Math.abs(Date.parse(d) - Date.parse(day)) < Math.abs(Date.parse(issues[best][0]) - Date.parse(day)) ? i : best), 0);
        setIndex(near);
        setExact(issues[near][0] === day ? null : day);
        setValue(null);
        setError(false);
        setPicked(false);
        setNotice(message);
        history.replaceState(history.state, '', '#year=' + day);
      };
      // 먼저 그 날짜로 바로 옮기고(반응이 즉시 보이게), 지면이 없는 날이면 뒤에서 가까운 발행일로 바로잡는다.
      if (!parseDate(target, today)) return null;
      if (target < FIRST_DAY) {
        show(FIRST_DAY, '창간 전 날짜라 1960년 8월 1일 창간호를 열었어요.');
        return FIRST_DAY;
      }
      show(target, '');
      let found: string | null = null;
      for (let k = 0; k <= 7 && !found; k++) {
        for (const sign of k === 0 ? [0] : dir ? [dir] : [1, -1]) {
          const day = shiftDay(target, sign * k, 0);
          if (id !== applyId.current) return null;
          if (day < FIRST_DAY || !parseDate(day, today)) continue;
          if (await hasPaper(day)) {
            found = day;
            break;
          }
        }
      }
      if (id !== applyId.current) return null;
      if (!found) {
        setNotice(target.replaceAll('-', '.') + ' 무렵에는 지면 이미지가 없어요.');
        return null;
      }
      if (found !== target) show(found, target.replaceAll('-', '.') + ' 지면이 없어 ' + found.replaceAll('-', '.') + ' 지면으로 옮겼어요.');
      return found;
    },
    [today],
  );

  function randomDay() {
    if (drawingRef.current) return;
    const day = drawDate(date, today);
    if (!day) return;
    applyId.current++;
    if (typing.current) clearTimeout(typing.current);
    setPreview(null);
    setNotice('');
    const reveal = () => {
      drawingRef.current = false;
      setReel(null);
      void applyDate(day);
      setPicked(true);
    };
    if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) return reveal();
    drawingRef.current = true;
    setReel(day);
    timers.current.push(window.setTimeout(reveal, 1800));
  }

  const wheel = useRef({ sum: 0, time: 0, moved: 0, part: -1 });
  useEffect(() => {
    const listeners = fields.current.map((input, k) => {
      const label = input?.parentElement;
      const scroll = (e: WheelEvent) => {
        if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || drawingRef.current) return;
        const state = wheel.current;
        const now = performance.now();
        const step = e.deltaY < 0 ? 1 : -1;
        const target = shiftDay(date, k === 2 ? step : 0, [12, 1, 0][k] * step);
        if (target < FIRST_DAY || target > today) return;
        e.preventDefault();
        if (now - state.time > 180 || state.part !== k || state.sum * e.deltaY < 0) state.sum = 0;
        state.time = now;
        state.part = k;
        state.sum += e.deltaY * (e.deltaMode ? 36 : 1);
        if (Math.abs(state.sum) < 32 || now - state.moved < 140) return;
        state.moved = now;
        state.sum = 0;
        if (typing.current) clearTimeout(typing.current);
        void applyDate(scrollTarget(target, step), step);
      };
      label?.addEventListener('wheel', scroll, { passive: false });
      return () => label?.removeEventListener('wheel', scroll);
    });
    return () => listeners.forEach(remove => remove());
  }, [date, today, applyDate]);

  /** 칸에서 바뀐 값을 바로 반영한다(칸이 다 차면 즉시, 아니면 잠깐 기다린 뒤). */
  function liveApply(parts: string[], k: number, immediate: boolean) {
    if (typing.current) clearTimeout(typing.current);
    const y = parseInt(parts[0], 10);
    if (parts[0].length < 4 || !y) return;
    const m = Math.min(12, Math.max(1, parseInt(parts[1], 10) || Number((exact ?? dialDate).slice(5, 7))));
    const dRaw = parseInt(parts[2], 10) || Number((exact ?? dialDate).slice(8, 10));
    const d = Math.min(daysIn(y, m), Math.max(1, dRaw));
    const target = toIso(y, m, d);
    if (!parseDate(target, today)) {
      setError(true);
      return;
    }
    const full = k === 0 ? parts[0].length === 4 : parts[k].length === 2;
    if (immediate || full) void applyDate(target);
    else typing.current = window.setTimeout(() => void applyDate(target), 500);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (sourceDialog.current?.open || sheet.current?.open || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      e.preventDefault();
      go(e.key === 'ArrowRight' ? 1 : -1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // 트랙패드 좌우 스와이프(휠 deltaX). 세로 스크롤은 건드리지 않는다.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let acc = 0;
    let lastEvent = 0;
    let lastStep = 0;
    function onWheel(e: WheelEvent) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastEvent > 200) acc = 0;
      lastEvent = now;
      acc += e.deltaX;
      if (Math.abs(acc) >= WHEEL_STEP && now - lastStep > WHEEL_COOLDOWN) {
        go(acc > 0 ? 1 : -1);
        lastStep = now;
        acc = 0;
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [go]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    drag.current = { x: e.clientX, moved: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d && e.buttons && Math.abs(e.clientX - d.x) > 10) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.style.setProperty('--drag', Math.max(-85, Math.min(85, (e.clientX - d.x) * .55)) + 'px');
    }
  }
  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    e.currentTarget.style.removeProperty('--drag');
    const dx = e.clientX - d.x;
    if (Math.abs(dx) >= DRAG_STEP) go(dx < 0 ? 1 : -1);
  }

  return (
    <main id="main-content" className={s.root}>
      <header className={s.head}>
        <Link href="/" className={s.brand}>
          <ArrowLeft size={17} />
          서울경제 <small><span className={s.wideTitle}>그때 그 시절</span><span className={s.phoneTitle}>타임머신</span></small>
        </Link>
        <nav>
          <Link href="/timemachine/collections">컬렉션</Link>
          <Link href="/timemachine/my"><span ref={vault}>내 보관함</span>{items.length > 0 && <b className={s.count}>{items.length}</b>}</Link>
        </nav>
      </header>

      <section className={s.dial} data-still={still} aria-label="연도 다이얼">
        <div className={s.landscape} data-print={print} data-annual={annual ? year : undefined}>
          <div key={era} className={s.scene} aria-hidden="true" style={{ backgroundImage: artwork }}>
            {print && <div className={s.street}>
              <i className={s.cloud} />
              {annual ? <i className={s.atmosphere} /> : <i className={s.tram} />}
              {(!annual || year <= 1965) && <><i className={s.leaf} /><i className={s.leaf} /><i className={s.leaf} /></>}
            </div>}
          </div>
          {print && <button type="button" className={s.pauseScene}
            aria-label={still ? '움직임 켜기' : '움직임 끄기'} onClick={() => setStill(!still)}><span>{still ? '움직임 켜기' : '움직임 끄기'}</span>{still ? <Play size={15}/> : <Pause size={15}/>}</button>}
          <p className={s.kicker}><strong>{annual ? date.replaceAll('-', '.') : tag === '창간' ? '서울경제 창간호' : tag || '서울경제 1면'}</strong><span>{date.replaceAll('-', ' . ')}{tag && '　/　' + tag}</span></p>
          <div className={s.year} aria-live="polite">
            <div key={date} className={s.yearText}>
              <b>{date.slice(0, 4)}</b>
              <span>{title}</span>
            </div>
          </div>

          <div
            ref={stage}
            inert={drawing}
            className={s.stage}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={e => {
              drag.current = null;
              e.currentTarget.style.removeProperty('--drag');
            }}
            onClickCapture={(e) => {
              if (drag.current?.moved) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {issues.map(([dialDay], i) => {
              const o = i - index;
              const day = o === 0 ? date : dialDay;
              if (Math.abs(o) > 2) return null;
              const near = Math.abs(o);
              const style = {
                '--x': Math.sign(o) * (near === 1 ? 0.48 : 0.72),
                '--r': o * 9 + 'deg',
                '--s': near === 0 ? 1 : 1 - near * 0.145,
                '--z': 10 - near,
                opacity: near === 0 ? 1 : near === 1 ? 0.91 : 0.65,
              } as CSSProperties;
              const img = (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={newspaperPreviewUrl(day, DIAL_PAPER_WIDTH)}
                  srcSet={newspaperPreviewSrcSet(day)}
                  sizes={DIAL_PAPER_SIZES}
                  fetchPriority={near === 0 ? 'high' : 'low'}
                  decoding="async"
                  alt={near === 0 ? day + ' 서울경제 1면' : ''}
                  draggable={false}
                  data-ready={loaded[day] ? '' : undefined}
                  ref={loaded[day] ? undefined : el => {
                    // SSR 중 이미 로드된 지면은 load 이벤트가 다시 오지 않는다.
                    if (el?.complete && el.naturalWidth) markReady(day, el.currentSrc || el.src);
                  }}
                  onLoad={(event) => {
                    markReady(day, event.currentTarget.currentSrc || event.currentTarget.src);
                  }}
                  onError={(event) => {
                    const el = event.currentTarget;
                    if (el.getAttribute('src') !== newspaperImageUrl(day)) {
                      el.removeAttribute('srcset');
                      el.src = newspaperImageUrl(day);
                    }
                  }}
                />
              );
              return near === 0 ? (
                <Link key={day} data-center href={issueLink(day)} className={(picked ? s.card + ' ' + s.picked : s.card) + (loaded[day] ? '' : ' ' + s.loading)} style={style} aria-label={day + ' 지면 크게 보기'}
                  draggable={false}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    setZoom(true);
                  }}
                >
                  {img}
                  <i className={s.grain} aria-hidden="true" />
                  <span className={s.magnifier} aria-hidden="true">
                    <span>지면 확대</span><ZoomIn size={19} strokeWidth={1.8} />
                  </span>
                  {turn && <PageTurn key={turn.key} src={loadedSrc[turn.from] ?? newspaperPreviewUrl(turn.from, DIAL_PAPER_WIDTH)} dir={turn.dir} onDone={endTurn} />}
                </Link>
              ) : (
                <button key={day} type="button" className={s.card + (loaded[day] ? '' : ' ' + s.loading)} style={style} onClick={() => go(o)} aria-label={day.slice(0, 4) + '년으로 넘기기'} tabIndex={-1}>
                  {img}
                  <i className={s.grain} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className={s.flipGuide} role="group" aria-label="좌우로 지면 넘기기">
            <button type="button" aria-label="이전 지면" onClick={() => go(-1)} disabled={index === 0}>
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <Hand size={19} strokeWidth={1.75} aria-hidden="true" /><em>옆으로 넘겨 보세요</em>
            <button type="button" aria-label="다음 지면" onClick={() => go(1)} disabled={index === last}>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
            <span aria-hidden="true">좌우로 넘기기</span>
          </div>
          {source && <button className={s.storyPin} type="button" aria-haspopup="dialog"
            aria-label={source.title + ' · 배경 이야기'} onClick={() => sourceDialog.current?.showModal()}>
            <span><Plus size={16} /> 배경 이야기</span>
          </button>}
          <small className={s.credit}>{print ? 'AI 판화' : 'AI 시대 배경'}</small>
        </div>
        {source && <dialog className={s.storyDialog} ref={sourceDialog} aria-label="배경 이야기"
          onClick={event => { if (event.target === event.currentTarget) sourceDialog.current?.close(); }}>
          <div>
            <button type="button" aria-label="닫기" onClick={() => sourceDialog.current?.close()}><X size={20}/></button>
            <div className={s.artwork} data-tram={era === 1960} style={{ backgroundImage: artwork }} />
            <section>
              <small>{year}년 · AI로 그린 시대 풍경</small>
              <h2>{source.title}</h2>
              <p>{source.note}</p>
              <footer>
                <time dateTime={source.date}>{source.date.replaceAll('-', '.')} 서울경제 1면</time>
                <strong>{source.source}</strong>
                <Link prefetch={false} href={issueLink(source.date)}>지면 보기 →</Link>
                {articleUrl && <a href={articleUrl} target="_blank" rel="noopener noreferrer">기사 기록 ↗</a>}
              </footer>
            </section>
          </div>
        </dialog>}
        <div className={s.reader}>
          {date === FIRST_DAY && <p className={s.invitation}>내가 태어난 날, 세상은 어떤 모습이었을까요?</p>}
          <div className={s.dayline}>
            <button type="button" disabled={drawing} aria-haspopup="dialog" onClick={() => { setDraftDay(date); sheet.current?.showModal(); }} aria-label={date+' 날짜 찾기'}>
              <InkIcon name="calendar"/>{date.slice(0,4)}년 {Number(date.slice(5,7))}월 {Number(date.slice(8))}일 <ChevronDown size={16}/>
            </button>
            <button onClick={randomDay} disabled={drawing}><InkIcon name="dice"/>{drawing ? '고르는 중…' : '날짜 뽑기'}</button>
          </div>
          <div className={s.ctas} inert={drawing}>
            <Link href={issueLink(date)}>이날 신문 읽기 <ArrowRight size={19}/></Link>
            <button onClick={toggleSave} aria-pressed={!!savedItem} aria-label={savedItem ? '보관함에서 지면 빼기' : '보관함에 지면 저장'}>
              <span ref={mobileFolder} className={s.miniFolder} data-landing={!!landing && savedItem?.id === landing || undefined}><i/>{savedItem && <Check size={16}/>}</span>
              {savedItem ? '저장됨' : '저장'}
            </button>
          </div>
          <dialog className={s.dateSheet} ref={sheet} aria-label="날짜 찾기" onClick={e=>{if(e.target===sheet.current) sheet.current?.close()}}>
            <form onSubmit={e=>{e.preventDefault();sheet.current?.close();void applyDate(draftDay)}}>
              <div><h2>어느 날이 궁금하세요?</h2><button type="button" aria-label="닫기" onClick={()=>sheet.current?.close()}><X size={22}/></button></div>
              <label>신문 발행일<input type="date" value={draftDay} required min={FIRST_DAY} max={today} onChange={e=>setDraftDay(e.target.value)}/></label>
              <p>신문이 없는 날은 가까운 발행일로 안내해요.</p>
              <aside style={{display:'flex',justifyContent:'space-between',fontSize:14}}>
                {[-1,1].map(n=><button key={n} type="button" disabled={!draftDay || (n < 0 ? draftDay <= FIRST_DAY : draftDay >= today)} onClick={()=>{sheet.current?.close();void applyDate(shiftDay(draftDay,n,0),n)}}>{n===-1?'← 하루 전':'하루 후 →'}</button>)}
              </aside>
              <button className={s.openDay}>이 날짜로 이동 <ArrowRight size={18}/></button>
              <div className={s.years}>
                <label htmlFor="dial-date">연도별 지면</label>
                <span className={s.yearPicker}><select id="dial-date" value={index} onChange={e=>{sheet.current?.close(); go(Number(e.target.value)-index)}}>
                  {issues.map(([day],i)=><option key={day} value={i}>{day.slice(0,4)}년</option>)}
                </select><ChevronDown size={16} aria-hidden="true"/></span>
              </div>
              <h3>기억에 남는 날들</h3>
              <section>{curated.map(([day,event])=><button type="button" key={day} onClick={()=>{sheet.current?.close();void applyDate(day)}}><b>{day.slice(0,4)}</b>{event}</button>)}</section>
            </form>
          </dialog>
        </div>
        <div className={controls.timeline} onPointerLeave={() => setPreview(null)}>
          {reel && <DateReels date={reel}/>}
          <div className={controls.ticks} aria-hidden="true">
            <svg viewBox="0 0 1060 22" preserveAspectRatio="none">
              <path d="M0 3Q200 1 353 3T705 3Q879 2 1060 3 M5 5Q140 2 219 4M780 4Q931 2 1054 5" />
              {issues.map(([day], i) => {
                const x = i * 1060 / last;
                const major = milestones.includes(i);
                return <path key={day} strokeWidth={major ? 1.8 : 1}
                  d={`M${x} 3q${i % 3 - 1} 4 ${i % 2 - .5} ${major ? 15 : 6 + i * 7 % 5}`}/>;
              })}
            </svg>
          </div>
          {!drawing && preview !== null && <div aria-hidden="true" className={controls.peek}
            style={{ '--at': (100 * preview / last) + '%' } as CSSProperties}>
            <div style={{ backgroundImage: `url(${sceneImage(Number(issues[preview][0].slice(0,4)))})` }} />
            <b>{issues[preview][0].slice(0,4)}</b>
            <span>{issues[preview][2]}</span>
          </div>}
          <input
            type="range" disabled={drawing}
            min={0}
            max={last}
            value={index}
            aria-label="연도 선택"
            aria-valuetext={date.slice(0, 4) + '년 ' + title}
            onPointerMove={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              setPreview(Math.max(0, Math.min(last, Math.round((e.clientX - rect.left - 7) * last / (rect.width - 14)))));
            }}
            onPointerUp={e => { if (e.pointerType !== 'mouse') setPreview(null); }}
            onKeyDown={e => {
              if (e.key === 'Escape') setPreview(null);
              else if (e.key.startsWith('Arrow')) setPreview(index);
            }}
            onBlur={() => setPreview(null)}
            onChange={e => { const next = Number(e.target.value); setPreview(next); go(next - index); }}
          />
          <div className={controls.labels}>
            {milestones.map(i => (
              <button key={i} type="button" style={{ left: (100 * i / last) + '%' }}
                onPointerEnter={e => { if (e.pointerType === 'mouse') setPreview(i); }}
                onFocus={e => { if (e.target.matches(':focus-visible')) setPreview(i); }}
                onBlur={() => setPreview(null)}
                data-year={issues[i][0].slice(0, 4)} aria-current={i === index ? 'date' : undefined} onClick={() => go(i - index)}>
                {issues[i][0].slice(0, 4)}
              </button>
            ))}
          </div>
        </div>
        <div className={controls.bar} data-wide-controls="">
          <div className={controls.dateRow} inert={drawing}>
            <button type="button" className={controls.step} aria-label="하루 전 (Shift: 한 달 전)" onClick={(e) => void applyDate(shiftDay(date, -1, e.shiftKey ? -1 : 0), -1)}>
              <ChevronLeft />
            </button>
          <form
            className={controls.find}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const day = value ?? date;
              if (!parseDate(day, today)) {
                setError(true);
                fields.current[0]?.focus();
                return;
              }
              void applyDate(day);
            }}
          >
            <label className={controls.calendar} title="달력에서 고르기">
              <InkIcon name="calendar"/>
              <input type="date" aria-label="달력에서 날짜 선택" min={FIRST_DAY} max={today} value={date}
                onChange={e => {
                  if (typing.current) window.clearTimeout(typing.current);
                  if (e.target.value) void applyDate(e.target.value);
                }} />
            </label>
            <div className={controls.date} role="group" aria-label="신문 발행일">
              {(['년', '월', '일'] as const).map((unit, k) => {
                const parts = (value ?? date).split('-');
                const size = k === 0 ? 4 : 2;
                return (
                  <label key={unit} title={unit + " 단위로 휠을 굴려 보세요"}>
                    <input
                      ref={(el) => {
                        fields.current[k] = el;
                      }}
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={unit === '년' ? '연도' : unit === '월' ? '월' : '일'}
                      value={parts[k] ?? ''}
                      maxLength={size}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, size);
                        const next = [...parts];
                        next[k] = digits;
                        setValue(next.join('-'));
                        setError(false);
                        liveApply(next, k, false);
                        if (digits.length === size && k < 2) fields.current[k + 1]?.focus();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                          e.stopPropagation();
                          return;
                        }
                        if (e.key === 'Backspace' && !e.currentTarget.value && k > 0) {
                          fields.current[k - 1]?.focus();
                          return;
                        }
                        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                        e.preventDefault();
                        e.stopPropagation();
                        const step = e.key === 'ArrowUp' ? 1 : -1;
                        const [yy, mm, dd] = parts.map((x) => parseInt(x, 10) || 0);
                        const now = [yy || 2000, mm || 1, dd || 1];
                        const lim = [Number(today.slice(0, 4)), 12, new Date(Date.UTC(now[0], now[1], 0)).getUTCDate()];
                        const lo = [1900, 1, 1];
                        const cur = now[k] + step;
                        now[k] = cur > lim[k] ? lo[k] : cur < lo[k] ? lim[k] : cur;
                        now[2] = Math.min(now[2], new Date(Date.UTC(now[0], now[1], 0)).getUTCDate());
                        const arrowed = toIso(now[0], now[1], now[2]);
                        setValue(arrowed);
                        setError(false);
                        liveApply(arrowed.split('-'), k, true);
                      }}
                      onBlur={(e) => {
                        if (k === 0 || !e.currentTarget.value) return;
                        const cur = (value ?? date).split('-');
                        cur[k] = cur[k].padStart(2, '0');
                        setValue(cur.join('-'));
                      }}
                    />
                    <span aria-hidden="true">{unit}</span>
                  </label>
                );
              })}
            </div>
          </form>
            <button type="button" className={controls.step} aria-label="하루 후 (Shift: 한 달 후)" onClick={(e) => void applyDate(shiftDay(date, 1, e.shiftKey ? 1 : 0), 1)}>
              <ChevronRight />
            </button>
          </div>
          <div className={controls.actions}>
            <button type="button" onClick={randomDay} disabled={drawing} className={controls.action}>
              <InkIcon name="dice"/>
              {drawing ? '고르는 중…' : '날짜 뽑기'}
            </button>
            <button type="button" onClick={toggleSave} disabled={drawing} className={controls.action} title={savedItem ? "보관함에서 빼기" : "내 보관함에 담기"} aria-pressed={!!savedItem}>
              <InkIcon name="save"/>
              {savedItem ? '저장됨' : '저장'}
            </button>
            <Link href={issueLink(date)} className={controls.ticket} inert={drawing}>
              이날 신문 읽기 <span><ArrowRight aria-hidden="true" /></span>
            </Link>
          </div>
        </div>
        {notice && <p role="status" className={s.notice}>{notice}</p>}
        {error && <p role="alert" className={s.error}>1900년 1월 1일부터 오늘까지의 날짜를 입력해 주세요.</p>}
        {full && <p role="alert" className={s.error}>보관함이 가득 찼어요. 지면을 빼고 담아 주세요.</p>}


      </section>

      <RelatedEditions date={date} />
      <section className={s.shelf}>
        <p id="curation" className={s.shelfKicker}>SEOUL ECONOMIC DAILY　 /　 CURATION</p>
        <div className={s.shelfHead}>
          <h2>주제로 읽는 시간</h2>
          <Link href="/timemachine/collections">
            모든 컬렉션 보기 <ArrowRight />
          </Link>
        </div>
        <CurationShelf />
      </section>
      <section className={s.shelf} id="vault">
        <p className={s.shelfKicker}>SEOUL ECONOMIC DAILY　 /　 MY VAULT</p>
        <div className={s.shelfHead}>
          <h2>내 보관함</h2>
          <Link href="/timemachine/my">
            내 보관함 전체 보기 <ArrowRight />
          </Link>
        </div>
        <div className={memoryRootClass} style={{ background: 'transparent', minHeight: 0 }}>
          <MyVaultPreview />
        </div>
      </section>
      {zoom && (
        <div className={s.zoom} role="dialog" aria-modal="true" aria-label={date + ' 지면 크게 보기'} onClick={() => setZoom(false)}>
          <div className={s.zoomBar} onClick={(e) => e.stopPropagation()}>
            <strong>
              {date.replaceAll('-', '.')} <span>{title}</span>
            </strong>
            <div>
              <button type="button" onClick={toggleSave} className={s.zoomSave}>
                {savedItem ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                {savedItem ? '저장됨' : '저장'}
              </button>
              <Link href={issueLink(date)} className={s.zoomOpen}>
                이날 신문 읽기 <ArrowRight />
              </Link>
              <button type="button" onClick={() => setZoom(false)} aria-label="닫기" className={s.zoomClose}>
                <X />
              </button>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={zoomPaper}
            key={date}
            src={newspaperLargeUrl(date)}
            alt={date + ' 서울경제 1면'}
            draggable={false}
            onClick={(e) => e.stopPropagation()}
            onError={(event) => {
              const el = event.currentTarget;
              if (el.getAttribute('src') !== newspaperImageUrl(date)) el.src = newspaperImageUrl(date);
            }}
          />
          {paperStack(true)}
          <button type="button" className={s.zoomPrev} aria-label="이전 지면" disabled={index === 0} onClick={(e) => { e.stopPropagation(); go(-1); }}>
            <ChevronLeft />
          </button>
          <button type="button" className={s.zoomNext} aria-label="다음 지면" disabled={index === last} onClick={(e) => { e.stopPropagation(); go(1); }}>
            <ChevronRight />
          </button>
        </div>
      )}
    </main>
  );
}
