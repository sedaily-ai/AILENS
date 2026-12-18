'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { newspaperPreviewUrl, newspaperImageUrl } from '@/features/news-feed/components/birthday/lib/birthdayNewspaper';
import { useBirthdayToday } from '@/features/news-feed/components/birthday/lib/useBirthdayToday';
import { journeys } from '@/features/news-feed/components/memory/data/journeys';
import { TIMEMACHINE_CONTENTS } from './contents';
import s from './Chronicle.module.css';

const issues = [
  [
    '1960-08-01',
    '창간',
    '첫 신문이 나오던 아침',
    '서울경제가 첫 호를 냈습니다. 한 장의 신문에 담긴 그날의 경제와 사람들을 만나보세요.',
  ],
  [
    '1970-07-07',
    '경부고속도로',
    '서울에서 부산까지',
    '경부고속도로가 완전히 열린 날. 더 가까워진 두 도시 사이로 사람과 물자가 오가기 시작했습니다.',
  ],
  [
    '1988-08-01',
    '복간',
    '다시, 서울경제',
    '1980년 11월 25일을 끝으로 멈췄던 윤전기가 다시 돌기 시작했습니다. 서울올림픽을 앞둔 여름이었습니다.',
  ],
  [
    '1997-12-04',
    '외환위기',
    '신문에 새겨진 세 글자, IMF',
    '국제통화기금과 구제금융 협상이 타결된 이튿날. 일터와 가계 앞에 놓인 변화를 지면에서 읽어보세요.',
  ],
  [
    '2002-05-31',
    '한일 월드컵',
    '거리로 나온 응원',
    '한일 월드컵이 막을 올렸습니다. 붉은 물결이 거리를 채우던 여름, 당신은 누구와 함께했나요?',
  ],
  [
    '2009-11-28',
    '아이폰 출시',
    '손안에 들어온 세상',
    '아이폰이 국내에 출시된 토요일. 그날 서울경제 1면을 장식한 소식은 따로 있었습니다.',
  ],
  [
    '2018-02-09',
    '평창 동계올림픽',
    '평창의 겨울',
    '겨울 올림픽이 강원도에서 막을 올렸습니다. 개막식이 열리기 전, 아침 신문은 어떤 소식을 전했을까요?',
  ],
  [
    '2020-03-12',
    '세계적 대유행',
    '멈춰 선 일상',
    '코로나19가 세계적 대유행으로 번진 봄. 출근길과 학교, 우리 동네 가게의 풍경도 달라졌습니다.',
  ],
  [
    '2025-08-01',
    '창간 65주년',
    '예순다섯 해의 기록',
    '첫 신문이 나온 지 65년. 창간호와 같은 8월 1일, 다시 서울경제의 첫 장을 펼칩니다.',
  ],
] as const;
const issueLink = (date: string) => '/timemachine/result#date=' + date;

export function TimemachinePage() {
  const [index, setIndex] = useState(0);
  const [playing, play] = useState(false);
  const [value, setValue] = useState<string | null>(null);
  const [filter, setFilter] = useState('추천');
  const [error, setError] = useState(false);
  const [date, tag, title] = issues[index];
  const today = useBirthdayToday();
  const input = useRef<HTMLInputElement>(null);
  const visible = journeys.filter((j) => filter === '추천' || (filter === '사람들') === Boolean(j.reader));
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function restore() {
      if (location.hash === '#find') {
        input.current?.focus();
        history.replaceState(history.state, '', location.pathname);
        return;
      }
      const params = new URLSearchParams(location.hash.slice(1));
      const shelf = params.get('shelf');
      if (shelf) {
        setFilter(shelf === 'people' ? '사람들' : shelf === 'desk' ? '서울경제' : '추천');
        document.getElementById('collections')?.scrollIntoView();
      }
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
        <nav aria-label="컬렉션 선택">
          {['추천', '서울경제', '사람들'].map((label, i) => (
            <button
              key={label}
              aria-pressed={filter === label}
              onClick={() => {
                setFilter(label);
                history.replaceState(history.state, '', '#shelf=' + ['all', 'desk', 'people'][i]);
              }}
            >
              {label}
            </button>
          ))}
          <Link href="/timemachine/collections">
            기록 서랍 보기 <ArrowRight />
          </Link>
        </nav>
        <div className={s.grid}>
          {visible.map((j) => (
            <a
              key={j.id}
              href={
                issueLink(j.days[0]) +
                '&series=' +
                j.id +
                '&from=' +
                ['all', 'desk', 'people'][['추천', '서울경제', '사람들'].indexOf(filter)]
              }
            >
              <div className={s.cover} style={{ backgroundImage: 'url(/timemachine/eras/' + j.cover + '.webp)' }}>
                <small>지면 {j.days.length}장</small>
                {j.days.slice(0, 3).map((day) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={day}
                    src={newspaperPreviewUrl(day)}
                    loading="lazy"
                    alt=""
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                ))}
              </div>
              <strong>
                {j.title} <ArrowRight />
              </strong>
              <span>
                {j.reader ? j.reader + ' · 독자 예시' : '서울경제'}　 /　{j.days[0].slice(0, 7).replace('-', '.')} —{' '}
                {j.days[j.days.length - 1].slice(0, 7).replace('-', '.')}
              </span>
            </a>
          ))}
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
    </main>
  );
}
