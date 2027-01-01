'use client';

import { useState } from 'react';
import { BirthdayNewspaperPhoto } from '../birthday/BirthdayNewspaperPhoto';
import { frontPageNotice } from '../birthday/lib/birthdayFrontPage';
import { isPaperlessSunday } from '../birthday/lib/birthdayNewspaper';
import type { PhotoState } from '../birthday/lib/birthdayNewspaperView';
import s from './ArchiveIssue.module.css';

export function ArchiveIssue({ date }: { date: string }) {
  const [status, setStatus] = useState<PhotoState>('loading');
  const notice = frontPageNotice(date);
  const unavailable =
    notice === 'before-founding'
      ? '서울경제 창간 전입니다.'
      : notice === 'suspended'
        ? '서울경제 휴간 기간입니다.'
        : isPaperlessSunday(date)
          ? '일요일 휴간으로 이날 발행된 신문이 없습니다.'
          : null;
  return (
    <div className={s.scan}>
      {unavailable ? (
        <p>{unavailable}</p>
      ) : status === 'missing' ? (
        <p role="status">
          {date} 1면 이미지를 불러오지 못했습니다. <button onClick={() => setStatus('loading')}>다시 시도</button>
        </p>
      ) : (
        <BirthdayNewspaperPhoto key={date} date={date} status={status} onStatus={setStatus} />
      )}
    </div>
  );
}
