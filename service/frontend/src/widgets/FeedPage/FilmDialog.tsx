'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, X } from 'lucide-react';
import styles from './FilmDialog.module.css';

export const FILMS = {
  guide: { id: 'guide', name: 'LENS 소개', title: '같은 뉴스도, 내 방식대로', duration: '0:48' },
  time: { id: 'time', name: '타임머신', title: '언제로 떠날까?', duration: '0:33' },
} as const;
export type Film = (typeof FILMS)[keyof typeof FILMS];

/** 소개 영상 창. film이 있을 때만 열리고, 영상 파일도 그때 처음 받는다. */
export function FilmDialog({ film, onClose, muted = false, footer }: {
  film: Film | null;
  onClose: () => void;
  /** 소리 없이 자막을 켠 채 시작한다. */
  muted?: boolean;
  /** 영상 아래 한 줄. */
  footer?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (film) dialog.current?.showModal();
  }, [film]);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label={film?.name ?? 'LENS 소개 영상'}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onClose={onClose}
    >
      <div className={styles.bar}>
        <strong>{film?.title}</strong>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="영상 닫기">
          <X size={22} aria-hidden />
        </button>
      </div>
      {film && (
        <video src={`/films/${film.id}.mp4`} controls playsInline autoPlay muted={muted} aria-label={film.name}>
          <track kind="captions" src={`/films/${film.id}-ko.vtt`} srcLang="ko" label="한국어" default={muted} />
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
      {film && footer && <div className={styles.bar}>{footer}</div>}
    </dialog>
  );
}
