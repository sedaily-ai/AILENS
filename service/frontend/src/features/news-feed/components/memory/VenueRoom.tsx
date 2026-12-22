'use client';

import { PaperMuseum } from './PaperMuseum';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Bookmark, Check, ChevronLeft, ChevronRight, Maximize2, Pause, Play, X, ZoomIn, ZoomOut } from 'lucide-react';
import { newspaperImageUrl, newspaperPreviewUrl } from '../birthday/lib/birthdayNewspaper';
import type { Curation } from './data/curations';
import { useDrawer } from './lib/memoryStore';
import s from './venueRoom.module.css';

const two = (n: number) => String(n).padStart(2, '0');
const printed = (date: string) => date.replaceAll('-', '.');

// 축소본이 준비되지 않은 날은 같은 날짜의 원본으로 한 번 더 시도한다.
export function Issue({ date, original = false }: { date: string; original?: boolean }) {
  const [source, setSource] = useState<'preview' | 'original' | 'missing'>(original ? 'original' : 'preview');
  if (source === 'missing') return <span className={s.missing}>지면을 불러오지 못했어요</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={printed(date) + ' 서울경제 1면'} draggable={false}
    src={source === 'preview' ? newspaperPreviewUrl(date) : newspaperImageUrl(date)}
    onError={() => setSource(source === 'preview' ? 'original' : 'missing')} />;
}

export function Reader({ date, close }: { date: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} className={s.reader} aria-label="서울경제 1면" onCancel={close}>
    <header>
      <strong>서울경제　{printed(date)}</strong>
      <button onClick={() => setZoom(!zoom)} aria-label={zoom ? '지면 축소' : '지면 확대'}>{zoom ? <ZoomOut /> : <ZoomIn />}</button>
      <button onClick={close} aria-label="지면 닫기"><X /></button>
    </header>
    <div className={s.scroll} data-zoom={zoom} tabIndex={0} role="region" aria-label="신문 원본">
      <Issue date={date} original />
    </div>
    <Link href={`/timemachine/result#date=${date}`}>그날 기사 보기 <ArrowUpRight size={16} /></Link>
  </dialog>;
}

export function Ticket({ item, index, born, open }: { item: Curation; index: number; born: number | null; open: () => void }) {
  const { items, save } = useDrawer();
  const [full, setFull] = useState(false);
  const day = item.days[index];
  const age = born ? Number(day.slice(0, 4)) - born : null;
  const saved = items.some(entry => entry.date === day && entry.original);
  const keep = () => {
    const added = save({ date: day, original: true, headline: item.title + ' · ' + printed(day),
      story: '', visibility: 'private', createdAt: new Date().toISOString(), photo: null });
    setFull(!added);
  };
  return <section className={s.ticket} aria-label="그날의 기록">
    <div className={s.details} aria-live="polite" aria-atomic="true">
      <div className={s.meta}>
        <time dateTime={day}>{printed(day)}</time>
        {age !== null && <span>{age < 0 ? `태어나기 ${-age}년 전` : `그때 나는 ${age}살`}</span>}
      </div>
      <h2>{item.notes?.[index] ?? item.title}</h2>
      <div className={s.actions}>
        <button onClick={open}><Maximize2 size={15} /> 1면 펼치기</button>
        <Link href={`/timemachine/result#date=${day}`}>그날 기사 <ArrowUpRight size={16} /></Link>
      </div>
    </div>
    <div className={s.stub}>
      {saved ? <Link href="/timemachine/my"><Check size={21} />담았어요</Link>
        : <button onClick={keep}><Bookmark size={21} />지면 담기</button>}
      <i aria-hidden="true" />
    </div>
    {full && !saved && <Link className={s.status} href="/timemachine/my" role="status">저장하지 못했어요. 보관함 확인하기 ↗</Link>}
  </section>;
}

export function VenueHeader() {
  return (
    <header className={s.header}>
      <Link href="/timemachine/collections"><ArrowLeft size={17} /> 컬렉션</Link>
      <Link href="/timemachine" className={s.brand}>서울경제</Link>
      <Link href="/timemachine/my">내 보관함</Link>
    </header>
  );
}

export function useSceneSwipe(step: (direction: number) => void) {
  const touch = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: React.TouchEvent) {
      const t = e.touches[0];
      touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd(e: React.TouchEvent) {
      const start = touch.current;
      touch.current = null;
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
    },
  };
}

export function VenueRoom({ item, born }: { item: Curation; born: number | null }) {
  const cinema = item.interest === 'movies';
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reading, setReading] = useState(false);
  const count = item.days.length;
  const day = item.days[index];
  const show = (next: number) => {
    setPlaying(false);
    setIndex((next + count) % count);
  };
  const swipe = useSceneSwipe(direction => { if (count > 1) show(index + direction); });
  const open = () => { setPlaying(false); setReading(true); };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (index === count - 1) setPlaying(false);
      else setIndex(index + 1);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [playing, index, count]);

  return <main className={s.room} data-venue={cinema ? 'cinema' : 'park'}>
    <VenueHeader />

    <div className={s.wrap} onKeyDown={e => {
      if (reading || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        show(index + (e.key === 'ArrowLeft' ? -1 : 1));
      }
    }}>
      <div className={s.heading}>
        <span>{cinema ? '서울경제 극장' : '서울경제 야구장'}</span>
        <h1>{item.title}</h1>
      </div>
      <div className={s.scene} {...swipe}>
        <div className={s.art}>
          {/* 공통 버튼의 :active 확대·축소가 장면 안에서 정렬에 쓰는 transform을 덮지 않게 한다. */}
          <button data-fx="own" className={s.screen} onClick={open} aria-label={printed(day) + ' 서울경제 1면 펼치기'}>
            {cinema ? <span className={s.projection} key={day}><Issue date={day} /></span>
              : <span className={s.led} key={day}><small>SEOUL ECONOMIC DAILY</small><b>{printed(day)}</b><span>서울경제　1면 보기 ↗</span></span>}
          </button>
          {!cinema && count > 1 && <>
            <button data-fx="own" className={s.plate} aria-label="홈플레이트를 눌러 다음 지면 보기"
              onClick={() => show(index + 1)} />
            <span key={day} className={s.ball} aria-hidden="true" />
          </>}
        </div>
        {count > 1 && <>
          <button data-fx="own" className={s.previous} onClick={() => show(index - 1)} aria-label="이전 지면"><ChevronLeft /></button>
          <button data-fx="own" className={s.next} onClick={() => show(index + 1)} aria-label="다음 지면"><ChevronRight /></button>
        </>}
      </div>
      <section className={s.console} aria-label={cinema ? '필름 선택' : '경기 연도 선택'}>
        <div className={s.caption}>
          <span>{cinema ? '상영 중' : count > 1 ? '홈을 눌러 넘기기' : '경기 기록'}　{two(index + 1)} / {two(count)}</span>
          {count > 1 && <button aria-pressed={playing} onClick={() => {
            if (!playing && index === count - 1) setIndex(0);
            setPlaying(!playing);
          }}>
            {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            {playing ? '일시정지' : cinema ? '연속 상영' : '이어 보기'}
          </button>}
        </div>
        {count > 1 && <div className={s.years}>
          {item.days.map((date, i) => <button key={date} aria-pressed={index === i}
            onClick={() => show(i)}>{date.slice(0, 4)}</button>)}
        </div>}
        <Ticket key={day} item={item} born={born} index={index} open={open} />
        <Link className={s.switch} href={`/timemachine/topic/${cinema ? 'cur-baseball' : 'cur-movies'}`}>
          {cinema ? '야구장으로 가기' : '극장으로 가기'} <ArrowUpRight size={16} />
        </Link>
      </section>
      <p className={s.fine}>{item.blurb}<br />배경은 AI로 그린 삽화입니다. 지면은 해당 날짜의 서울경제 1면이며<br />주제별 날짜와 설명은 편집팀이 확인하고 있어요.</p>
    </div>
    <PaperMuseum topic={item.id} />
    {reading && <Reader date={day} close={() => setReading(false)} />}
  </main>;
}
