'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Play, X } from 'lucide-react';
import { BirthEditionDialog, BirthdayDeck } from '@/features/news-feed';
import styles from './HomeFilms.module.css';

const FILMS = [
  { id: 'guide', name: 'LENS 소개', title: '같은 뉴스도, 내 방식대로', duration: '0:48' },
  { id: 'time', name: '타임머신', title: '언제로 떠날까?', duration: '0:33' },
] as const;

export function HomeFilms({ compact = false }: { compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const guide = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = guide.current;
    if (!player) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      if (motion.matches || document.hidden || dialog.current?.open) player.pause();
      else if (!player.currentTime) void player.play().catch(() => {});
    };
    update();
    motion.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      motion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  const [birthday, setBirthday] = useState(false);
  const [film, setFilm] = useState<(typeof FILMS)[number] | null>(null);

  return (
    <section className={compact ? styles.compact : styles.films} aria-label={compact ? "LENS 소개 영상" : "LENS 소개와 타임머신"}>
      {FILMS.map((item) => {
        const video = (
          <button
            key={item.id}
            type="button"
            aria-haspopup="dialog"
            aria-label={`${item.name} 영상 재생, ${item.title}, ${item.duration}`}
            className={`${styles.cover} ${styles[item.id]}`}
            onClick={() => {
              guide.current?.pause();
              setFilm(item);
              dialog.current?.showModal();
            }}
          >
            <span className={styles.name}>{item.name}</span>
            <strong>{item.title}</strong>
            <span className={styles.play}>
              <Play size={13} fill="currentColor" aria-hidden />
              {!compact && '영상 보기'}
              <span>{item.duration}</span>
            </span>
            {!compact && <span className={styles.thumbnail} aria-hidden />}
          </button>
        );
        if (!compact && item.id === 'guide') return (
          <video key={item.id} ref={guide} muted playsInline controls preload="metadata"
            className={styles.intro} aria-label="LENS 소개 영상" poster="/films/guide-preview.webp" src="/films/guide.mp4">
            <track kind="captions" src="/films/guide-ko.vtt" srcLang="ko" label="한국어" default />
          </video>
        );
        if (compact) return video;
        return (
          <div key={item.id} className={styles.split}>
            {video}
            <button type="button" className={styles.birthday} aria-haspopup="dialog" onClick={() => setBirthday(true)}>
              <span className={styles.cards} aria-hidden><BirthdayDeck /></span>
              <span className={styles.name}>생일 특별판</span>
              <strong>내가 태어난 날</strong>
              <span className={styles.open}>신문 펼치기 <ArrowUpRight size={15} aria-hidden /></span>
            </button>
          </div>
        );
      })}
      {!compact && <Link className={styles.memories} href="/timemachine/memories" prefetch={false}>
        <strong>타임머신 · 그때 그 시절</strong><span>연도별로 둘러보기 ↗</span>
      </Link>}
      {birthday && <BirthEditionDialog home={null} onClose={() => setBirthday(false)} />}
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-label={film?.name ?? 'LENS 소개 영상'}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={() => setFilm(null)}
      >
        <div className={styles.bar}>
          <strong>{film?.title}</strong>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="영상 닫기">
            <X size={22} aria-hidden />
          </button>
        </div>
        {film && (
          <video src={`/films/${film.id}.mp4`} controls playsInline autoPlay aria-label={film.name}>
            <track kind="captions" src={`/films/${film.id}-ko.vtt`} srcLang="ko" label="한국어" />
            <a href={`/films/${film.id}.mp4`}>영상 파일 열기</a>
          </video>
        )}
        {film?.id === 'time' && (
          <div className={styles.bar}>
            <Link href="/timemachine" prefetch={false} onNavigate={() => dialog.current?.close()}>
              타임머신에서 그날의 신문 보기 <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
        )}
      </dialog>
    </section>
  );
}
