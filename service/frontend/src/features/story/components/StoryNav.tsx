'use client';

import Link from 'next/link';
import Image from 'next/image';
import { STORY_BUNDLES } from '@/shared/constants/storyBundles';
import s from './storyNav.module.css';

/** 화면 위 고정 "오늘의 지면" 복귀 버튼. */
export function StoryBack() {
  return <Link href="/" className={s.back}>← 오늘의 지면</Link>;
}

/** 글 끝 "다음 묶음" — 같은 날 묶음을 차례로 이어 본다. */
export function StoryNext({ current }: { current: string }) {
  const list = STORY_BUNDLES.filter((b) => b.date === (STORY_BUNDLES.find((x) => x.href === current)?.date ?? b.date));
  const i = list.findIndex((b) => b.href === current);
  if (i < 0 || list.length < 2) return null;
  const others = [...list.slice(i + 1), ...list.slice(0, i)];
  const [next, ...more] = others;
  return (
    <nav className={s.next} aria-label="다음 묶음">
      <p className={s.k}>다음 묶음 · {i + 1} / {list.length}</p>
      <Link href={next.href} className={s.card}>
        <span className={s.photo}><Image src={next.image} alt="" fill sizes="(max-width: 700px) 100vw, 260px" /></span>
        <span className={s.txt}>
          <span className={s.tag}>{next.tag} · {next.compare}</span>
          <b>{next.title}</b>
          <span className={s.deck}>{next.deck}</span>
          <span className={s.go}>이어서 보기 →</span>
        </span>
      </Link>
      <ul className={s.more}>
        {more.map((b) => <li key={b.href}><Link href={b.href}>{b.title}</Link></li>)}
        <li><Link href="/">오늘의 지면으로</Link></li>
      </ul>
    </nav>
  );
}
