'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { FILMS, FilmDialog, type Film } from './FilmDialog';
import styles from './HomeFilms.module.css';

/** 로컬 첫 화면 시안(HomePreview)에서 쓰는 한 줄짜리 영상 버튼. 실제 홈의 영상은 news-feed의 GuideFilm이다. */
export function HomeFilms() {
  const [film, setFilm] = useState<Film | null>(null);
  return (
    <section className={styles.compact} aria-label="LENS 소개 영상">
      {Object.values(FILMS).map((item) => (
        <button
          key={item.id}
          type="button"
          aria-haspopup="dialog"
          aria-label={`${item.name} 영상 재생, ${item.title}, ${item.duration}`}
          className={styles.cover}
          onClick={() => setFilm(item)}
        >
          <span>{item.name}</span>
          <span className={styles.play}>
            <Play size={13} fill="currentColor" aria-hidden />
            <span>{item.duration}</span>
          </span>
        </button>
      ))}
      <FilmDialog film={film} onClose={() => setFilm(null)} />
    </section>
  );
}
