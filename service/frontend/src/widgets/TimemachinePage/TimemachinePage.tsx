'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { newspaperPreviewUrl, newspaperImageUrl } from '@/features/news-feed/components/birthday/lib/birthdayNewspaper';
import { useBirthdayToday } from '@/features/news-feed/components/birthday/lib/useBirthdayToday';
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
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const [date, tag, title, copy] = issues[index];
  const today = useBirthdayToday();
  const dialog = useRef<HTMLDialogElement>(null);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.hash.slice(1));
      const legacy = params.get('date');
      if (legacy && parseDate(legacy)) {
        location.replace(issueLink(legacy));
        return;
      }
      const found = issues.findIndex(([id]) => id === params.get('year'));
      if (found >= 0) setIndex(found);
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
    setIndex(next);
    history.replaceState(history.state, '', '#year=' + issues[next][0]);
  }
  function calendar() {
    play(false);
    setError(false);
    setValue(date);
    dialog.current?.showModal();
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
            <button onClick={calendar}>
              <CalendarDays />
              날짜로 찾기
            </button>
            <Link href="/timemachine/drawer">
              <Archive />내 아카이브
            </Link>
          </nav>
        </header>
        <section className={s.stage}>
          <div className={s.lead}>
            <p className={s.kicker}>THE SEOUL ECONOMIC DAILY　 /　 SINCE 1960</p>
            <h1>
              서울경제가
              <br />
              기록한 시간<span>.</span>
            </h1>
            <div key={date} className={s.story} aria-live={playing ? 'off' : 'polite'}>
              <div className={s.dateline}>
                <time>{date.replaceAll('-', '.')}</time>　{tag}
              </div>
              <h2>{title}</h2>
              <p>{copy}</p>
              <a className={s.open} href={issueLink(date)}>
                그날의 1면과 영수증 <ArrowRight />
              </a>
            </div>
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
      <section className={s.features}>
        <h2>서울경제 기획전</h2>
        <div>
          {TIMEMACHINE_CONTENTS.map((c) => (
            <a
              key={c.slug}
              href={c.href}
              style={{ backgroundImage: 'linear-gradient(transparent,#140f0aee),url(' + c.thumbnail + ')' }}
            >
              <small>{c.period}</small>
              <strong>{c.title} ↗</strong>
            </a>
          ))}
        </div>
        <Link href="/timemachine/collections">사람들의 컬렉션 →</Link>
      </section>
      <dialog ref={dialog} className={s.calendar} aria-label="날짜로 찾기">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!parseDate(value, today)) {
              setError(true);
              return;
            }
            location.assign(issueLink(value));
          }}
          noValidate
        >
          <button type="button" aria-label="닫기" onClick={() => dialog.current?.close()}>
            <X />
          </button>
          <label>
            어느 날로 돌아갈까요?
            <input
              type="date"
              min="1900-01-01"
              max={today}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(false);
              }}
            />
          </label>
          {error && <p role="alert">1900년 1월 1일부터 오늘까지의 날짜를 입력해 주세요.</p>}
          <button type="submit">신문과 영수증 펼치기 →</button>
        </form>
      </dialog>
    </main>
  );
}
