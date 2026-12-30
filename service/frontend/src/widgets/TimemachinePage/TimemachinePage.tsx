'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { newspaperPreviewUrl, newspaperImageUrl } from '@/features/news-feed/components/birthday/lib/birthdayNewspaper';
import { useBirthdayToday } from '@/features/news-feed/components/birthday/lib/useBirthdayToday';
import { JourneyDecks, JourneyDrawer, MEMORY_PATHS, memoryRootClass } from '@/features/news-feed';
import type { Journey } from '@/features/news-feed/components/memory/data/journeys';
import { journeys } from '@/features/news-feed/components/memory/data/journeys';
import { TIMEMACHINE_CONTENTS } from './contents';
import s from './Chronicle.module.css';

import { issues } from '@/features/news-feed/components/memory/data/dialIssues';

export { issues };
const issueLink = (date: string) => '/timemachine/result#date=' + date;

export function TimemachinePage() {
  const [index, setIndex] = useState(0);
  const [playing, play] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [drawer, setDrawer] = useState<Journey | null>(null);
  const [date, tag, title] = issues[index];
  const today = useBirthdayToday();
  const input = useRef<HTMLInputElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function restore() {
      if (location.hash === '#find') {
        input.current?.focus();
        history.replaceState(history.state, '', location.pathname);
        return;
      }
      const params = new URLSearchParams(location.hash.slice(1));
      if (params.get('shelf')) document.getElementById('collections')?.scrollIntoView();
      const legacy = params.get('date');
      if (legacy && parseDate(legacy)) {
        location.replace(issueLink(legacy));
        return;
      }
      const year = params.get('year');
      if (year && parseDate(year)) {
        const distance = (day: string) => Math.abs(Date.parse(day) - Date.parse(year));
        setIndex(issues.reduce((nearest, [day], i) => (distance(day) < distance(issues[nearest][0]) ? i : nearest), 0));
      }
    }
    restore();
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (index === issues.length - 1) play(false);
      else {
        setIndex(index + 1);
        history.replaceState(history.state, '', '#year=' + issues[index + 1][0]);
      }
    }, 6000);
    return () => clearTimeout(timer);
  }, [playing, index]);
  useEffect(() => {
    const rail = track.current;
    if (!rail) return;
    const selected = rail.children[index] as HTMLElement;
    rail.scrollTo({
      left: selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [index]);
  function select(i: number) {
    play(false);
    const next = (i + issues.length) % issues.length;
    setValue(null);
    setError(false);
    setIndex(next);
    history.replaceState(history.state, '', '#year=' + issues[next][0]);
  }
  return (
    <main id="main-content" className={s.root}>
      <div className={s.hero}>
        <div className={s.city} aria-hidden="true">
          <div
            key={date}
            className={s.scene}
            style={{
              backgroundImage: 'url(/timemachine/eras/' + date.slice(0, 4) + '.webp)',
              backgroundPosition: index === 0 ? 'left center' : 'center',
            }}
          />
          {date === '2018-02-09' && <div className={s.snow} />}
        </div>
        <header className={s.head}>
          <Link href="/" className={s.brand}>
            <ArrowLeft size={17} />
            서울경제 <small>타임머신</small>
          </Link>
          <nav>
            <Link href="/timemachine/drawer">
              <Archive />내 아카이브
            </Link>
          </nav>
        </header>
        <section className={s.stage}>
          <div className={s.lead}>
            <p className={s.kicker}>THE SEOUL ECONOMIC DAILY　 /　 SINCE 1960</p>
            <h1>
              당신이 기억하는 그날,
              <br />
              세상은 어땠을까요<span>?</span>
            </h1>
            <form
              className={s.find}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const day = value ?? date;
                if (!parseDate(day, today)) {
                  setError(true);
                  input.current?.focus();
                  return;
                }
                location.assign(issueLink(day));
              }}
            >
              <CalendarDays aria-hidden="true" />
              <input
                ref={input}
                type="date"
                aria-label="신문 발행일"
                min="1900-01-01"
                max={today}
                value={value ?? date}
                onFocus={() => play(false)}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError(false);
                }}
              />
              <button type="submit">
                그날로 가기 <ArrowRight />
              </button>
            </form>
            {error && <p role="alert">1900년 1월 1일부터 오늘까지의 날짜를 입력해 주세요.</p>}
            <a href={issueLink(date)} key={date} className={s.caption} aria-live={playing ? 'off' : 'polite'}>
              {date.replaceAll('-', '.')}　{tag} · {title} <ArrowRight />
            </a>
          </div>
          <a href={issueLink(date)} key={'paper' + date} className={s.paper} aria-label={date + ' 서울경제 지면 열기'}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={newspaperPreviewUrl(date)}
              alt={date + ' 서울경제 1면'}
              onError={(event) => {
                const img = event.currentTarget;
                if (img.getAttribute('src') !== newspaperImageUrl(date)) img.src = newspaperImageUrl(date);
              }}
            />
          </a>
        </section>
        <section className={s.timeline} aria-label="서울경제 연표">
          <div className={s.controls}>
            <button
              onClick={() => {
                setValue(null);
                setError(false);
                if (!playing && index === issues.length - 1) setIndex(0);
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? '일시 정지' : '연표 재생'}
            </button>
            <small>배경 · 시대별 AI 재현 이미지</small>
            <button aria-label="이전 지면" onClick={() => select(index - 1)}>
              <ChevronLeft />
            </button>
            <span>
              {String(index + 1).padStart(2, '0')} / {String(issues.length).padStart(2, '0')}
            </span>
            <button aria-label="다음 지면" onClick={() => select(index + 1)}>
              <ChevronRight />
            </button>
          </div>
          <div
            ref={track}
            className={s.track}
            onKeyDown={(e) => {
              if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
              e.preventDefault();
              const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + issues.length) % issues.length;
              select(next);
              (track.current?.children[next] as HTMLElement)?.focus({ preventScroll: true });
            }}
          >
            {issues.map(([id, label], i) => (
              <button key={id} aria-pressed={index === i} onClick={() => select(i)}>
                <b>{id.slice(0, 4)}</b>
                <small>{label}</small>
              </button>
            ))}
          </div>
        </section>
      </div>
      <section id="collections" className={s.shelf}>
        <p className={s.kicker}>SEOUL ECONOMIC DAILY　 /　 COLLECTIONS</p>
        <h2>시간을 모은 사람들</h2>
        <nav aria-label="컬렉션 더보기">
          <Link href={MEMORY_PATHS.collections}>
            컬렉션 더보기 <ArrowRight />
          </Link>
        </nav>
        <div className={memoryRootClass} style={{ background: 'transparent', minHeight: 0 }}>
          <JourneyDecks
            items={journeys.slice(0, 3)}
            from="all"
            onOpen={setDrawer}
          />
        </div>
        <details>
          <summary>서울경제 인터랙티브 기획전</summary>
          {TIMEMACHINE_CONTENTS.map((c) => (
            <a key={c.slug} href={c.href}>
              {c.title} ↗
            </a>
          ))}
        </details>
      </section>
      {drawer && (
        <div className={memoryRootClass}>
          <JourneyDrawer key={drawer.id} journey={drawer} onClose={() => setDrawer(null)} />
        </div>
      )}
    </main>
  );
}
