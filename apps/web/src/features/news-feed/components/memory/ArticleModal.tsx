'use client';

import { useEffect, useRef } from 'react';
import { weekdayOf } from '../birthday/lib/birthdayFrontPage';
import type { MemoryArticle } from './lib/dayArticles';
import styles from './memory.module.css';

/** 기사 전문 보기 — 제목, 발행일, 섹션, 요지, 서울경제 원문 링크(스펙 3.2). Esc·바깥 누르기·닫기로 닫는다. */
export function ArticleModal({ article, date, onClose }: { article: MemoryArticle; date: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const [y, m, d] = date.split('-').map(Number);
  return <div className={styles.backdrop} onClick={onClose}>
    <div className={styles.modal} role="dialog" aria-modal="true" aria-label={article.title} onClick={event => event.stopPropagation()}>
      <h2>{article.title}</h2>
      <p className={styles.modalMeta}>{y}년 {m}월 {d}일 {weekdayOf(date)}요일 · {article.section}</p>
      <p>{article.excerpt || article.summary || '요지를 불러오지 못했어요. 원문에서 확인해 주세요.'}</p>
      <div className={styles.modalActions}>
        {article.href && <a className={styles.action} data-primary href={article.href} target="_blank" rel="noopener noreferrer">원문 보기 →</a>}
        <button ref={close} type="button" className={styles.action} onClick={onClose}>닫기</button>
      </div>
    </div>
  </div>;
}
