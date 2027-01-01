'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cake, CalendarDays, X } from 'lucide-react';
import { isPaperlessSunday, newspaperPreviewSrcSet, newspaperPreviewUrl } from '../birthday/lib/birthdayNewspaper';
import { MEMORY_PATHS } from '../memory/data/memoryRoutes';
import { previousPaper } from '../memory/data/paperCalendar';
import { BirthdayDial } from './BirthdayDial';
import s from './BirthdayPaper.module.css';

const WEEKDAYS = '일월화수목금토';
const read = (date: string) => { const [y, m, d] = date.split('-').map(Number); return { y, m, d, weekday: WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()] }; };

/** 그날 신문이 없어 앞선 신문을 보일 때의 안내. 일요일이 아니면 신문이 안 나온 날인지 보관본이 빠진 날인지 알 수 없어 '1면이 없어'라고만 쓴다. */
function insteadNotice(day: string, issue: string): string | null {
  if (day === issue) return null;
  const from = read(day), to = read(issue);
  const when = `${to.y === from.y ? '' : `${to.y}년 `}${to.m}월 ${to.d}일자`;
  return `${from.y}년 ${from.m}월 ${from.d}일은 ${isPaperlessSunday(day) ? '일요일 휴간이라' : '1면이 없어'} ${when} 1면을 보여드립니다`;
}

/** 홈의 '내 생일 신문' — 20년 전 오늘(day)의 1면을 펼쳐 두고, '다른 날짜 보기'를 누르면 다이얼을 연다. date는 오늘 지면의 날짜. */
export function BirthdayPaper({ date, day }: { date: string; day: string }) {
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState(false);
  const issue = previousPaper(day);
  const shown = missing ? null : issue;
  const at = read(shown ?? day);
  const notice = shown && insteadNotice(day, shown);
  return (
    <section className={s.root} aria-labelledby="home-birthday">
      <div className={s.head}>
        <h2 id="home-birthday"><Cake size={19} aria-hidden />내 생일 신문</h2>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <><X size={16} aria-hidden />닫기</> : <><CalendarDays size={16} aria-hidden />다른 날짜 보기</>}
        </button>
      </div>
      <div className={s.desk} data-page={shown ? '' : undefined}>
        {shown && (
          <Link href={`${MEMORY_PATHS.result}#date=${shown}`} prefetch={false} className={s.page} aria-label={`${at.y}년 ${at.m}월 ${at.d}일 서울경제 1면 펼치기`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 1면 사진은 날짜로 정해진 축소 주소를 그대로 쓴다. */}
            <img src={newspaperPreviewUrl(shown)} srcSet={newspaperPreviewSrcSet(shown)} sizes="(max-width: 767px) 92vw, 800px" alt="" width={1024} height={1422} loading="lazy" decoding="async" onError={() => setMissing(true)} />
          </Link>
        )}
        {open ? <BirthdayDial date={date} /> : (
          <div className={s.note}>
            <p className={s.when}>{notice ? '20년 전 오늘의 직전 발행일' : '20년 전 오늘'}</p>
            <p className={s.date}>{at.y}년 {at.m}월 {at.d}일 <span>{at.weekday}요일</span></p>
            <p className={s.info}>{shown ? notice ?? '그날 아침 서울경제 1면입니다' : '이날의 1면을 불러오지 못했어요. 다른 날짜를 골라 보세요'}</p>
            {shown && <Link href={`${MEMORY_PATHS.result}#date=${shown}`} prefetch={false} className={s.go}>이 신문 펼쳐 보기 →</Link>}
          </div>
        )}
      </div>
    </section>
  );
}
