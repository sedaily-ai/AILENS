'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Play, X } from 'lucide-react';
import styles from './HomeFilms.module.css';

const FILMS = [
  { id: 'guide', name: 'LENS 소개', title: '같은 뉴스도, 내 방식대로', duration: '0:45' },
  { id: 'time', name: '타임머신', title: '언제로 떠날까?', duration: '0:35' },
] as const;

export function HomeFilms() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [film, setFilm] = useState<(typeof FILMS)[number] | null>(null);

  return (
    <section className={styles.films} aria-label="LENS 소개 영상">
      {FILMS.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-haspopup="dialog"
          aria-label={`${item.name} 영상 재생, ${item.title}, ${item.duration}`}
          className={`${styles.cover} ${styles[item.id]}`}
          onClick={() => {
            setFilm(item);
            dialog.current?.showModal();
          }}
        >
          <span className={styles.name}>{item.name}</span>
          <strong>{item.title}</strong>
          <span className={styles.play}><Play size={13} fill="currentColor" aria-hidden /> {item.duration}</span>
        </button>
      ))}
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
