'use client';

// 홈과 지난 지면의 타임머신. 발행일 기준 10·20·30년 전으로 이동하거나 직접 날짜를 고른다.
// 월별 지면 자료의 기사 한 건을 미리 보여 주고, 결과 화면에서 원본과 주요 기사를 읽는다.
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Cake, ChevronsUpDown, Keyboard, Newspaper, Ticket } from 'lucide-react';
import styles from './PaperTimeMachine.module.css';
import { SITE_URL } from '@/shared/constants/site';
import { cardTeasers, TimeDeck, type TimeView } from './TimeDeck';
import { ArchiveSky } from './ArchiveSky';
import { FRONT_PAGE_RULES, frontPageNotice } from '../birthday/lib/birthdayFrontPage';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import { BirthEditionDialog } from './BirthEditionDialog';
import { PaperDateInput } from './PaperDateInput';
import { PaperDateWheel } from './PaperDateWheel';
import { frontRequestDate, loadSedailyNewspaperMonth, newspaperImageUrl } from '../birthday/lib/birthdayNewspaper';

const OFFSETS = [10, 20, 30] as const;

function eraFor(date: string) {
  const year = Number(date.slice(0, 4));
  return year < 2000 ? 'sunset' : year < 2010 ? 'violet' : 'blue';
}

/** 서울경제 창간일 — 입력 가능한 가장 이른 날. */
const FIRST_ISSUE = FRONT_PAGE_RULES.founded;

/** N년 전 같은 날(2월 29일이면 28일). 다이얼이 가리킬 날짜. */
function yearsAgo(date: string, years: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dd = Math.min(d, new Date(Date.UTC(y - years, m, 0)).getUTCDate());
  return `${y - years}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

function weekday(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return wd + '요일';
}

function dateLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일 ${weekday(date)}자`;
}

function tiltIssue(event: React.PointerEvent<HTMLAnchorElement>) {
  if (event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const link = event.currentTarget;
  const bounds = link.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  link.style.setProperty('--turn-x', `${-y * 6}deg`);
  link.style.setProperty('--turn-y', `${x * 9}deg`);
}

function flattenIssue(event: React.PointerEvent<HTMLAnchorElement>) {
  event.currentTarget.style.removeProperty('--turn-x');
  event.currentTarget.style.removeProperty('--turn-y');
}

export function PaperTimeMachine({ date, colors }: { date: string; colors: { bg: string; ink: string; inkSoft: string; meta: string; rule: string; hair: string; photoBg: string } }) {
  /** 다이얼이 가리키는 날(굴리는 즉시)과 지면을 불러올 날(멈추고 잠깐 뒤 따라옴). */
  const [sel, setSel] = useState(() => yearsAgo(date, 10));
  const [shown, setShown] = useState(sel);
  const [view, setView] = useState<TimeView>('cards');
  const drawn = typeof view === 'string' ? null : view;
  const showPaper = view !== 'cards';
  useEffect(() => {
    if (sel === shown) return;
    const t = window.setTimeout(() => setShown(sel), 280);
    return () => window.clearTimeout(t);
  }, [sel, shown]);
  function jump(iso: string, nextView: TimeView = 'date') {
    setView(nextView);
    setTyping(false);
    setSel(iso);
    setShown(iso);
  }
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const modeButton = useRef<HTMLButtonElement>(null);
  function leaveInput() {
    setTyping(false);
    modeButton.current?.focus({ preventScroll: true });
  }
  const stage = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [loaded, setLoaded] = useState('');
  const [brokenImg, setBrokenImg] = useState('');
  useEffect(() => {
    const el = stage.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      el.toggleAttribute('data-away', !entry.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const today = useBirthdayToday();
  const issueDate = frontRequestDate(shown);
  const target = issueDate > date ? shown : issueDate;
  const unavailable = frontPageNotice(target) === 'suspended'
    ? '서울경제가 발행을 쉬던 시기예요.'
    : issueDate > date ? '일요일은 신문을 발행하지 않아요.' : '';
  const [front, setFront] = useState({ date: '', headline: '' });
  const needTitle = view === 'date' && !unavailable;

  useEffect(() => {
    if (!needTitle) return;
    let alive = true;
    const [y, m] = target.split('-').map(Number);
    let retry: number | undefined;
    async function load(retried: boolean) {
      const month = await loadSedailyNewspaperMonth(y, m);
      if (!alive) return;
      if (!month && !retried) {
        retry = window.setTimeout(() => void load(true), 800);
        return;
      }
      // 목록 순서는 기사 중요도가 아니다. 광고를 빼고 사진 설명보다 기사 제목을 우선한다.
      const titles = (month?.days[target] ?? [])
        .map((article) => article.title.trim())
        .filter((title) => title && title !== '[광고]');
      const headline = titles.find((title) => !title.startsWith('[사진]')) ?? titles[0] ?? '';
      setFront({ date: target, headline });
    }
    void load(false);
    return () => {
      alive = false;
      window.clearTimeout(retry);
    };
  }, [target, needTitle]);

  const [year, month, day] = target.split('-');
  const era = eraFor(target);
  const offset = OFFSETS.find((years) => shown === yearsAgo(date, years));
  const sameDay = date === today && shown.slice(5) === date.slice(5) && shown === target;
  const when = offset && sameDay ? `${offset}년 전 오늘` : `${year}년 ${Number(month)}월 ${Number(day)}일`;
  const pending = needTitle && front.date !== target;
  const noImage = unavailable || brokenImg === target;
  const action = noImage ? '그날의 기록 보기' : '그날의 신문 펼치기';

  return (
    <section ref={stage} data-era={era} data-paused={paused || undefined}
      className={`ptm ${styles.archive}`} aria-label="타임머신 — 지난 서울경제 1면">
      <div className={styles.stage} data-drawn={!!drawn || undefined}>
        <span className={styles.scene} aria-hidden><ArchiveSky era={era} /></span>
        <TimeDeck key={date} date={date} selected={shown} view={view}
          onPick={(issue) => jump(issue[0], issue)} onBack={() => setView('cards')}
          paused={paused} onPause={() => setPaused(!paused)} />
        {/* 다이얼에는 고른 날을 남기고 결과 화면은 미리 본 신문과 같은 발행일로 연다. */}
        {showPaper && (
          <Link href={`/timemachine/result#date=${target}`} className={`ptm-link ${styles.issue}`} prefetch={false}
            onPointerMove={paused ? undefined : tiltIssue} onPointerLeave={flattenIssue} onPointerCancel={flattenIssue}>
            <time className={styles.date} dateTime={target}>
              <span className="sr-only">{dateLabel(target)}</span>
              <span className={styles.year} key={year} aria-hidden>{year}</span>
              <span className={styles.day} aria-hidden>{Number(month)}월 {Number(day)}일<br/>{weekday(target)}</span>
            </time>
            <span className={`ptm-img ${styles.mount}`}>
              {noImage ? (
                <span className={styles.empty}><Newspaper size={30} aria-hidden />{unavailable || '이날의 1면 사진을 불러오지 못했어요.'}</span>
              ) : (
                <span key={target} className={styles.paper} data-loaded={loaded === target || undefined}>
                  <Image onError={() => setBrokenImg(target)} onLoad={({ currentTarget: img }) => {
                    img.parentElement?.style.setProperty('aspect-ratio', `${img.naturalWidth} / ${img.naturalHeight}`);
                    setLoaded(target);
                  }} data-loaded={loaded === target || undefined}
                    src={`${SITE_URL}${newspaperImageUrl(target)}`} alt="" fill sizes="200px" style={{ objectFit: 'contain' }} />
                </span>
              )}
            </span>
            <span className={styles.caption} aria-live="polite" aria-busy={pending}>
              {shown !== target && <small>일요일 휴간으로 다음 날 신문을 보여드려요.</small>}
              {drawn ? (
                <><b>{drawn[2]}</b><span>{cardTeasers[drawn[1]]}</span></>
              ) : (
                <b className="ptm-title">{noImage ? '다른 날짜의 신문도 찾아보세요.' : pending
                  ? '그날의 기사를 찾고 있어요.' : front.headline || `${when}, 어떤 뉴스가 1면에 실렸을까요?`}</b>
              )}
              <span className={styles.more}><Ticket size={17} aria-hidden />{action}<ArrowRight size={17} aria-hidden /></span>
            </span>
          </Link>
        )}
      </div>
      <div className={styles.tabs} role="group" aria-label="몇 년 전">
        {OFFSETS.map((offset) => {
          const iso = yearsAgo(date, offset);
          return (
            <button key={offset} type="button" className="ptm-tab" aria-pressed={view === 'date' && sel === iso}
              onClick={() => jump(iso)}>{offset}년 전</button>
          );
        })}
      </div>
      <div className={styles.panel}>
        <div className={styles.options}>
          <button type="button" aria-haspopup="dialog" onClick={() => setBirthdayOpen(true)}>
            <Cake size={16} aria-hidden />내 생일 신문
          </button>
          <button type="button" ref={modeButton} className="ptm-clear" onClick={() => setTyping(!typing)}>
            {typing ? <><ChevronsUpDown size={15} aria-hidden />다이얼로 고르기</> : <><Keyboard size={16} aria-hidden />숫자로 입력</>}
          </button>
        </div>
        {typing ? (
          <PaperDateInput value={sel} first={FIRST_ISSUE} last={date} onCancel={leaveInput}
            onApply={iso => { jump(iso); leaveInput(); }} />
        ) : (
          <PaperDateWheel value={sel} first={FIRST_ISSUE} last={date} onChange={(iso) => { setView('date'); setSel(iso); }} colors={colors} />
        )}
      </div>
      {/* 타임머신 소개 영상. 누르기 전에는 미리보기 그림만 받는다. */}
      <video className={styles.film} src="/films/time.mp4" poster="/films/time-preview.webp"
        controls playsInline preload="none" aria-label="타임머신 소개 영상">
        <track kind="captions" src="/films/time-ko.vtt" srcLang="ko" label="한국어" />
        <a href="/films/time.mp4">영상 파일 열기</a>
      </video>
      {birthdayOpen && <BirthEditionDialog home={null} onClose={() => setBirthdayOpen(false)} />}
    </section>
  );
}
