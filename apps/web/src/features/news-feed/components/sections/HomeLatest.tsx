'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { RailItem } from '@/shared/ui/list/HotLettersRail';
import { plainHeadline } from '../../lib/plainHeadline';
import { postedAgo } from '../../lib/postedAgo';
import { useMinute } from '../../lib/useMinute';
import s from './HomeLatest.module.css';

export type LatestItem = RailItem & { date: string; publishedAt?: string | null };

/** 홈 대표 기사 오른쪽 '최신 글' — 전체보기(/lens) 오른쪽 목록과 같은 글을 나온 시각과 함께 보여 준다. */
export function HomeLatest({ items }: { items: LatestItem[] }) {
  const now = useMinute();
  return (
    <section className={s.root} aria-labelledby="home-latest">
      <header className={s.head}>
        <h2 id="home-latest">최신 글</h2>
        <em>AI 재구성</em>
        <Link href="/lens" aria-label="최신 글 전체보기">전체보기 →</Link>
      </header>
      <ol className={s.list}>
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href}>
              <span className={s.text}>
                <h3>{plainHeadline(item.title)}</h3>
                <span><b>{item.label}</b> <time dateTime={item.publishedAt ?? item.date}>{postedAgo(item.publishedAt, item.date, now)}</time></span>
              </span>
              <span className={s.photo}>{item.thumb && <Image src={item.thumb} alt="" fill sizes="100px"
                onLoad={({ currentTarget: img }) => img.toggleAttribute('data-wide', img.naturalWidth >= 2.4 * img.naturalHeight)} />}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
