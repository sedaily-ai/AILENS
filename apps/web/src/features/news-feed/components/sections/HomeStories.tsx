'use client';

import Image from 'next/image';
import Link from 'next/link';
import { MEMORY_PATHS } from '../memory/data/memoryRoutes';
import { PaperTimeMachine } from './PaperTimeMachine';
import type { StoryColumn, StoryLink } from '../../lib/dayCard';
import s from './HomeStories.module.css';

function Meta({ category, story }: { category: string; story: StoryLink }) {
  return <span className={s.meta}><b>{category}</b><time dateTime={story.date}>{story.date.replaceAll('-', '.')}</time></span>;
}

/** 홈 소개 영상 아래 '그 시절 이야기'. 한 칸이 한 주제이고, 세 주제가 날마다 바뀐다. 나머지는 '전체보기'로 타임머신에서 본다. 오른쪽에는 타임머신 카드 뽑기를 둔다. date는 오늘 지면의 날짜. */
export function HomeStories({ date, columns }: { date: string; columns: StoryColumn[] }) {
  return (
    <section className={s.root} aria-labelledby="home-stories">
      <header className={s.head}>
        <h2 id="home-stories">그 시절 이야기</h2>
        <Link href={MEMORY_PATHS.collections} prefetch={false} aria-label="그 시절 이야기 전체보기">전체보기 →</Link>
      </header>
      <div className={s.columns}>
        {columns.map((column) => (
          <ul key={column.id}>
            <li>
              <Link href={column.lead.href} prefetch={false}>
                <span className={s.photo}><Image src={column.image} alt="" fill unoptimized /></span>
                <span className={s.lead}><span><h3>{column.lead.title}</h3><p>{column.excerpt}</p></span></span>
                <Meta category={column.category} story={column.lead} />
              </Link>
            </li>
            {column.more.map((story) => (
              <li key={story.href}>
                <Link href={story.href} prefetch={false}>
                  <h3 title={story.title}>{story.title}</h3>
                  <Meta category={column.category} story={story} />
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className={s.deck}><PaperTimeMachine date={date} /></div>
    </section>
  );
}
