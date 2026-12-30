'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Cake } from 'lucide-react';
import { FRONT_PAGE_RULES } from '../birthday/lib/birthdayFrontPage';
import { frontRequestDate } from '../birthday/lib/birthdayNewspaper';
import { MEMORY_PATHS } from '../memory/data/memoryRoutes';
import { dayCardLabel, dayStoryLabel, type DayCards } from '../../lib/dayCard';
import { yearsAgo } from '../../lib/yearsAgo';
import { GuideFilm } from './GuideFilm';
import { PaperDateWheel } from './PaperDateWheel';
import s from './HomeTop.module.css';

const WHEEL_COLORS = { bg: '#fff', ink: '#fff', inkSoft: '#fff', meta: '#e9e4da', hair: '#aeb4bb' };

function BirthdayPaper({ date }: { date: string }) {
  const [day, setDay] = useState(() => yearsAgo(date, 10));
  // 일요일은 신문이 없어 다음 날 신문으로 간다. 그날이 아직 오지 않았으면 고른 날짜를 그대로 넘긴다.
  const issue = frontRequestDate(day);
  return (
    <section className={s.birthday} aria-labelledby="home-birthday">
      <Image src="/films/old-street.png" alt="" fill sizes="980px" className={s.street} />
      <div className={s.head}>
        <h2 id="home-birthday"><Cake size={17} aria-hidden />내 생일 신문</h2>
        <Link href={`${MEMORY_PATHS.result}#date=${issue > date ? day : issue}`} prefetch={false}>생일 신문 보기</Link>
      </div>
      <p>내가 태어난 날 세상에는 어떤 일이 일어났을까요?</p>
      <PaperDateWheel value={day} first={FRONT_PAGE_RULES.founded} last={date} onChange={setDay} colors={WHEEL_COLORS} intro />
    </section>
  );
}

/** 홈 지면의 첫 구역 — 소개 영상, 내 생일 신문, 20년 전 오늘의 카드뉴스와 많이 읽힌 이야기(둘 다 날마다 바뀐다). date는 오늘 지면의 날짜. */
export function HomeTop({ date, dayCards }: { date: string; dayCards?: DayCards }) {
  const { card, story } = dayCards ?? {};
  return (
    <div className={s.top}>
      <GuideFilm />
      <div className={s.side}>
        <BirthdayPaper key={date} date={date} />
        <ul className={s.picks}>
          {dayCards && card && (
            <li>
              <Link href={card.href} prefetch={false}>
                <span className={s.crop}><Image src={card.image} alt="" fill sizes="(max-width: 1099px) 50vw, 200px" /><small>AI 삽화</small></span>
                <span className={s.meta}><b>{dayCardLabel(card.date, dayCards.day)}</b><time dateTime={card.date}>{card.date.replaceAll('-', '.')}</time></span>
                <strong>{card.title}</strong>
              </Link>
            </li>
          )}
          {story && (
            <li>
              <Link href={story.href} prefetch={false}>
                <span className={s.crop}><i style={story.cover} /><small>AI 삽화</small></span>
                <span className={s.meta}><b>{dayStoryLabel(story)}</b><span>글 {story.count}편</span></span>
                <strong>{story.title}</strong>
              </Link>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
