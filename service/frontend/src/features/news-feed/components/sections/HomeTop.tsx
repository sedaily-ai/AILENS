import type { ReactNode } from 'react';
import { BirthdayPaper } from './BirthdayPaper';
import { GuideFilm } from './GuideFilm';
import s from './HomeTop.module.css';

/** 홈 지면의 첫 구역 — 소개 영상, 내 생일 신문, 배너들(banners, widgets가 조립해 넘긴다). date는 오늘 지면의 날짜. */
export function HomeTop({ date, banners }: { date: string; banners?: ReactNode }) {
  return (
    <div className={s.top}>
      <GuideFilm />
      <div className={s.side}>
        <BirthdayPaper key={date} date={date} />
        {banners}
      </div>
    </div>
  );
}
