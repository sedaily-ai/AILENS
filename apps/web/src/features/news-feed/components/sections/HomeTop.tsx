import type { ReactNode } from 'react';
import { GuideFilm } from './GuideFilm';
import s from './HomeTop.module.css';

/** 홈 지면의 마지막 구역(에디터 톡 아래) — 소개 영상과 배너들(banners, widgets가 조립해 넘긴다). */
export function HomeTop({ banners }: { banners?: ReactNode }) {
  return (
    <div className={s.top}>
      <GuideFilm />
      <div className={s.side}>
        {banners}
      </div>
    </div>
  );
}
