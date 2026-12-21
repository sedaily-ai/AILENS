'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Shuffle, X } from 'lucide-react';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { newspaperPreviewUrl, newspaperImageUrl, newspaperThumbUrl, newspaperLargeUrl } from '@/features/news-feed/components/birthday/lib/birthdayNewspaper';
import { useBirthdayToday } from '@/features/news-feed/components/birthday/lib/useBirthdayToday';
import { JourneyDecks, JourneyDrawer, MyVaultPreview, memoryRootClass, useDrawer } from '@/features/news-feed';
import { journeys, type Journey } from '@/features/news-feed/components/memory/data/journeys';
import { issues as curated } from './TimemachinePage';
import { DIAL_YEAR_DATES } from './dialYears';
import { PageTurn } from './PageTurn';
import s from './Dial.module.css';

/** 다이얼 카드 목록 — 해마다 한 장. 큐레이션된 해(창간·월드컵 등)는 그 날짜와 이름을 쓰고, 나머지는 대표 지면(보통 8월 1일). */
const issues: readonly (readonly [string, string, string])[] = DIAL_YEAR_DATES.map(([year, rep]) => {
  const c = curated.find(([day]) => day.startsWith(year + '-'));
  if (c) return [c[0], c[1], c[2]] as const;
  const [, m, d] = rep.split('-');
  return rep.endsWith('-08-01')
    ? ([rep, `창간 ${year - 1960}주년`, '8월 1일 지면'] as const)
    : ([rep, '', `${Number(m)}월 ${Number(d)}일 지면`] as const);
});
/** 배경 시대 사진 — 그 해 사진이 없으면 그 해 이전의 가장 가까운 큐레이션 연도를 쓴다. */
const eraYears = curated.map(([day]) => Number(day.slice(0, 4)));
const eraOf = (year: number) => [...eraYears].reverse().find((y) => y <= year) ?? eraYears[0];

/** 보관함에 쌓아 보여 주는 최대 장수(그 이상은 숫자로만). */
const STACK_MAX = 7;

const issueLink = (date: string) => '/timemachine/result#date=' + date;
const WHEEL_STEP = 40; // 트랙패드 좌우 스와이프가 이만큼 쌓이면 한 장 넘김
const WHEEL_COOLDOWN = 280; // ms — 관성 스크롤이 여러 장을 넘기지 않게 한다
const DRAG_STEP = 50; // px
const FIRST_DAY = '1960-08-01';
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
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [drawer, setDrawer] = useState<Journey | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [picked, setPicked] = useState(false);
  const [exact, setExact] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const applyId = useRef(0);
  const typing = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const router = useRouter();
  const vault = useRef<HTMLDivElement>(null);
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
  // 가운데 지면 날짜가 바뀌면, 직전 지면이 이미 불러와져 있을 때 그 지면이 말려 넘어가는 연출을 건다.
  const [prevDate, setPrevDate] = useState(date);
  const [turn, setTurn] = useState<{ from: string; dir: 1 | -1; key: number } | null>(null);
  if (prevDate !== date) {
    setPrevDate(date);
    setTurn(loaded[prevDate] ? { from: prevDate, dir: date > prevDate ? 1 : -1, key: (turn?.key ?? 0) + 1 } : null);
  }
  const endTurn = useCallback(() => setTurn(null), []);
  const tag = exact ? '' : dialTag;
  const title = exact ? Number(date.slice(5, 7)) + '월 ' + Number(date.slice(8, 10)) + '일 지면' : dialTitle;

  const go = useCallback(
    (delta: number) => {
      if (drawingRef.current) return;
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

  // 첫 진입: #year= 가 있으면 가장 가까운 연도 카드로 시작한다.
  useEffect(() => {
    function restore() {
      if (location.hash === '#find') {
        fields.current[0]?.focus();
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
      setIndex(issues.reduce((best, [day], i) => (distance(day) < distance(issues[best][0]) ? i : best), 0));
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
    const from = stage.current?.querySelector('[data-center]')?.getBoundingClientRect();
    const to = vault.current?.getBoundingClientRect();
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = document.createElement('img');
    el.src = newspaperThumbUrl(day);
    el.alt = '';
    el.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;object-fit:cover;object-position:top;z-index:60;pointer-events:none;box-shadow:0 14px 34px #000a;transform-origin:center`;
    document.body.appendChild(el);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const fly = el.animate(
      [
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.55}px,${dy * 0.35 - 60}px) scale(.62) rotate(8deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px,${dy}px) scale(.28) rotate(16deg)`, opacity: 0.85 },
      ],
      { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)' },
    );
    fly.onfinish = () => el.remove();
    fly.oncancel = () => el.remove();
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
      const id = ++applyId.current;
      const show = (day: string, message: string) => {
        const near = issues.reduce((best, [d], i) => (Math.abs(Date.parse(d) - Date.parse(day)) < Math.abs(Date.parse(issues[best][0]) - Date.parse(day)) ? i : best), 0);
        setIndex(near);
        setExact(day);
        setValue(null);
        setError(false);
        setPicked(false);
        setNotice(message);
        history.replaceState(history.state, '', '#year=' + day);
      };
      // 먼저 그 날짜로 바로 옮기고(반응이 즉시 보이게), 지면이 없는 날이면 뒤에서 가까운 발행일로 바로잡는다.
      if (!parseDate(target, today)) return null;
      show(target, '');
      let found: string | null = null;
      for (let k = 0; k <= 7 && !found; k++) {
        for (const sign of k === 0 ? [0] : dir ? [dir] : [1, -1]) {
          const day = shiftDay(target, sign * k, 0);
          if (!parseDate(day, today)) continue;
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

  /** 아무 날 — 1960년 8월 1일부터 오늘 사이의 무작위 날짜로 간다. */
  async function randomDay() {
    if (drawingRef.current) return;
    drawingRef.current = true;
    setDrawing(true);
    const from = Date.parse(FIRST_DAY);
    const to = Date.parse(today);
    for (let tries = 0; tries < 6; tries++) {
      const day = new Date(from + Math.random() * (to - from)).toISOString().slice(0, 10);
      if (await applyDate(day)) {
        setPicked(true);
        break;
      }
    }
    drawingRef.current = false;
    setDrawing(false);
  }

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

  function onPointerDown(e: React.PointerEvent) {
    drag.current = { x: e.clientX, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (d && Math.abs(e.clientX - d.x) > 10) d.moved = true;
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) >= DRAG_STEP) go(dx < 0 ? 1 : -1);
  }

  return (
    <main id="main-content" className={s.root}>
      <div className={s.bg} aria-hidden="true">
        <div key={date} className={s.scene} style={{ backgroundImage: 'url(/timemachine/eras/' + eraOf(Number(date.slice(0, 4))) + '.webp)' }} />
      </div>
      <header className={s.head}>
        <Link href="/" className={s.brand}>
          <ArrowLeft size={17} />
          서울경제 <small>타임머신</small>
        </Link>
        <nav>
          <Link href="/timemachine/collections">컬렉션</Link>
          <Link href="/timemachine/my">내 보관함{items.length > 0 && <b className={s.count}>{items.length}</b>}</Link>
        </nav>
      </header>

      <section className={s.dial} aria-label="연도 다이얼">
        <p className={s.kicker}>당신이 기억하는 그날, 세상은 어땠을까요?</p>
        <div className={s.year} aria-live="polite">
          <button type="button" aria-label="이전 지면" onClick={() => go(-1)} disabled={index === 0}>
            <ChevronLeft />
          </button>
          <div key={date} className={s.yearText}>
            <b>{date.slice(0, 4)}</b>
            <span>{tag ? tag + ' · ' + title : title}</span>
          </div>
          <button type="button" aria-label="다음 지면" onClick={() => go(1)} disabled={index === last}>
            <ChevronRight />
          </button>
        </div>

        <div
          ref={stage}
          className={s.stage}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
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
            if (Math.abs(o) > 3) return null;
            const near = Math.abs(o);
            const style = {
              '--x': o * 0.62,
              '--r': o * 7 + 'deg',
              '--s': near === 0 ? 1 : Math.max(0.6, 0.86 - near * 0.06),
              '--z': 10 - near,
              opacity: near === 0 ? 1 : near === 1 ? 0.55 : near === 2 ? 0.28 : 0.1,
            } as CSSProperties;
            const img = (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={newspaperPreviewUrl(day)}
                alt={near === 0 ? day + ' 서울경제 1면' : ''}
                draggable={false}
                data-ready={loaded[day] ? '' : undefined}
                onLoad={() => setLoaded((prev) => (prev[day] ? prev : { ...prev, [day]: true }))}
                onError={(event) => {
                  const el = event.currentTarget;
                  if (el.getAttribute('src') !== newspaperImageUrl(day)) el.src = newspaperImageUrl(day);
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
                {turn && <PageTurn key={turn.key} src={newspaperPreviewUrl(turn.from)} dir={turn.dir} onDone={endTurn} />}
              </Link>
            ) : (
              <button key={day} type="button" className={s.card + (loaded[day] ? '' : ' ' + s.loading)} style={style} onClick={() => go(o)} aria-label={day.slice(0, 4) + '년으로 넘기기'} tabIndex={-1}>
                {img}
                <i className={s.grain} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className={s.scrub}>
          <span>{issues[0][0].slice(0, 4)}</span>
          <input
            type="range"
            min={0}
            max={last}
            value={index}
            aria-label="연도 선택"
            aria-valuetext={date.slice(0, 4) + '년'}
            onChange={(e) => go(Number(e.target.value) - index)}
          />
          <span>{issues[last][0].slice(0, 4)}</span>
        </div>
        <p className={s.hint}>지면을 누르면 크게 볼 수 있어요 · 연도만 입력해도 이동해요 · ← → 키 · 트랙패드 좌우 스와이프 · 드래그</p>

        <div className={s.dateRow}>
          <button type="button" className={s.step} aria-label="하루 전 (Shift: 한 달 전)" onClick={(e) => void applyDate(shiftDay(date, -1, e.shiftKey ? -1 : 0), -1)}>
            <ChevronLeft />
          </button>
        <form
          className={s.find}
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
          <CalendarDays aria-hidden="true" />
          <div className={s.ymd} role="group" aria-label="신문 발행일">
            {(['년', '월', '일'] as const).map((unit, k) => {
              const parts = (value ?? date).split('-');
              const size = k === 0 ? 4 : 2;
              return (
                <label key={unit} className={k === 0 ? s.ymdY : s.ymdMD}>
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
          <button type="button" className={s.step} aria-label="하루 후 (Shift: 한 달 후)" onClick={(e) => void applyDate(shiftDay(date, 1, e.shiftKey ? 1 : 0), 1)}>
            <ChevronRight />
          </button>
        </div>
        <div className={s.draw}>
          <button type="button" onClick={randomDay} disabled={drawing} className={s.drawButton}>
            <Shuffle aria-hidden="true" />
            {drawing ? '고르는 중…' : '아무 날'}
          </button>
          <button type="button" onClick={toggleSave} disabled={drawing} className={savedItem ? s.saveButton + ' ' + s.saved : s.saveButton} aria-pressed={!!savedItem}>
            {savedItem ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
            {savedItem ? '담았어요' : '담기'}
          </button>
          <Link href={issueLink(date)} className={s.open}>
            그날 영수증·기사 보기 <ArrowRight />
          </Link>
        </div>
        {notice && <p role="status" className={s.notice}>{notice}</p>}
        {error && <p role="alert" className={s.error}>1900년 1월 1일부터 오늘까지의 날짜를 입력해 주세요.</p>}
        {full && <p role="alert" className={s.error}>보관함이 가득 찼어요. 지면을 빼고 담아 주세요.</p>}

        <div ref={vault} className={s.vault}>
          <button type="button" className={mine.length === 0 ? s.vaultStack + ' ' + s.vaultBlank : s.vaultStack} onClick={() => router.push('/timemachine/my')} aria-label={'내 보관함 ' + mine.length + '장 보러 가기'}>
            {mine.slice(0, STACK_MAX).reverse().map((item, i, arr) => {
              const mid = (arr.length - 1) / 2;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={item.id}
                  src={newspaperThumbUrl(item.date)}
                  alt=""
                  draggable={false}
                  style={{ left: i * 34, top: 8 + Math.abs(i - mid) * 3, '--r': (i - mid) * 3 + 'deg' } as CSSProperties}
                />
              );
            })}
            {mine.length > 0 && (
              <b key={mine.length} className={s.vaultBadge}>
                {mine.length}
              </b>
            )}
            <span className={s.vaultLabel}>
              내 보관함{mine.length > 0 ? ' · ' + mine.length + '장' : ''}
              {mine.length === 0 && <small>마음에 드는 지면을 담아 보세요</small>}
            </span>
          </button>
        </div>
      </section>

      <section className={s.shelf}>
        <p className={s.shelfKicker}>SEOUL ECONOMIC DAILY　 /　 COLLECTIONS</p>
        <div className={s.shelfHead}>
          <h2>시간을 모은 사람들</h2>
          <Link href="/timemachine/collections">
            컬렉션 더보기 <ArrowRight />
          </Link>
        </div>
        <div className={memoryRootClass} style={{ background: 'transparent', minHeight: 0 }}>
          <JourneyDecks items={journeys.slice(0, 3)} from="all" onOpen={setDrawer} />
        </div>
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
              {date.replaceAll('-', '.')} <span>{tag ? tag + ' · ' + title : title}</span>
            </strong>
            <div>
              <button type="button" onClick={toggleSave} className={s.zoomSave}>
                {savedItem ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                {savedItem ? '담았어요' : '담기'}
              </button>
              <Link href={issueLink(date)} className={s.zoomOpen}>
                영수증·기사 보기 <ArrowRight />
              </Link>
              <button type="button" onClick={() => setZoom(false)} aria-label="닫기" className={s.zoomClose}>
                <X />
              </button>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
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
          <button type="button" className={s.zoomPrev} aria-label="이전 지면" disabled={index === 0} onClick={(e) => { e.stopPropagation(); go(-1); }}>
            <ChevronLeft />
          </button>
          <button type="button" className={s.zoomNext} aria-label="다음 지면" disabled={index === last} onClick={(e) => { e.stopPropagation(); go(1); }}>
            <ChevronRight />
          </button>
        </div>
      )}
      {drawer && (
        <div className={memoryRootClass}>
          <JourneyDrawer key={drawer.id} journey={drawer} onClose={() => setDrawer(null)} />
        </div>
      )}
    </main>
  );
}
