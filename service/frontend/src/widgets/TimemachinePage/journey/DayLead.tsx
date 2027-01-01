'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { loadDayArticles } from '@/features/news-feed/components/memory/lib/dayArticles';
import { newspaperPreviewUrl } from '@/features/news-feed/components/birthday/lib/newspaperUrls';
import { isHeadline, issueFor } from './today';
import s from './journey.module.css';

/** 첫 화면 왼쪽: 고른 해의 오늘 신문 1면과 머리기사. 신문이 없는 날은 가까운 날의 신문을 날짜와 함께 보여 준다. */
export function DayLead({ day, label }: { day: string; label: string }) {
  const issue = issueFor(day);
  const [headline, setHeadline] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let active = true;
    void loadDayArticles(issue).then(result => {
      // 서버가 다른 날 신문을 대신 주면 날짜와 제목이 어긋난다.
      if (!active) return;
      setSettled(true);
      if (result.status === 'ok' && !result.substitutedFor) setHeadline(result.articles.find(article => isHeadline(article.title))?.title ?? null);
    });
    return () => { active = false; };
  }, [issue]);
  const [year, month, date] = day.split('-').map(Number);
  const href = '/timemachine/result#date=' + issue;
  return <>
    <div className={`${s.caption} ${s.dayCaption}`}>
      <span>{label}</span>
      <div className={s.year}>{year}</div>
      <p>{month}월 {date}일{issue !== day && <small> {Number(issue.slice(5, 7))}월 {Number(issue.slice(8))}일자 신문</small>}</p>
      <h2>{headline ? <Link prefetch={false} href={href}>{headline}</Link> : settled && <Link prefetch={false} href={href}>그날의 서울경제 1면</Link>}</h2>
    </div>
    <Link prefetch={false} className={s.frontPage} href={href} aria-label={`${issue} 서울경제 1면 보기`}>
      <Image unoptimized fill src={newspaperPreviewUrl(issue, 640)} alt={issue + ' 서울경제 신문 1면'} onError={event => { event.currentTarget.parentElement!.hidden = true; }} />
    </Link>
  </>;
}
