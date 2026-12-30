'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { lensPath } from '@ailens/domain';
import { clearRecentSearches, getRecentSearches, removeRecentSearch } from '@/shared/lib/search/recentSearches';
import { DEFAULT_PARAMS, loadSearchIndex, search, topKeywords, type SearchRecord } from '@/shared/lib/search/searchIndex';
import styles from './HeaderSearch.module.css';

interface Props {
  q: string;
  onSearch: (term: string, from: 'typed' | 'recent' | 'keyword') => void;
  onOpenArticle: () => void;
  /** 누른 버튼이 사라질 때 포커스를 입력칸으로 돌려 패널이 닫히지 않게 한다. */
  onKeepFocus: () => void;
}

/** 헤더 검색창 아래 패널 — 비어 있으면 최근 검색어와 키워드, 입력하면 추천 기사. 기준은 전체 메뉴(SearchOverlay)와 같다. */
export function HeaderSearchPanel({ q, onSearch, onOpenArticle, onKeepFocus }: Props) {
  const [items, setItems] = useState<SearchRecord[] | null>(null);
  // 패널은 열릴 때만 마운트되므로(서버 렌더 없음) 처음 렌더에서 바로 저장소를 읽어도 된다.
  const [recent, setRecent] = useState(() => getRecentSearches());
  useEffect(() => {
    let cancelled = false;
    // 목록을 못 받아도 검색 자체는 결과 페이지에서 다시 시도한다.
    loadSearchIndex().then((rows) => { if (!cancelled) setItems(rows); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const keywords = useMemo(() => (items ? topKeywords(items, 3, 8) : []), [items]);
  const articles = useMemo(() => (items && q ? search(items, { ...DEFAULT_PARAMS, q }).slice(0, 5) : []), [items, q]);

  if (q) {
    return (
      <div className={styles.panel}>
        {articles.length > 0 && (
          <ul className={styles.articles} aria-label="추천 기사">
            {articles.map(({ rec }) => (
              <li key={rec.i}>
                <Link href={lensPath({ id: rec.i, date: rec.d, category: rec.c || null })} prefetch={false} onClick={onOpenArticle}>
                  <b>{rec.h}</b>
                  <small>{rec.c || '기타'} · {rec.d.replaceAll('-', '.')}</small>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {items && !articles.length && <p className={styles.note}>‘{q}’에 맞는 이슈가 없어요. 다른 단어로 찾아볼까요?</p>}
        <button type="button" className={styles.all} onClick={() => onSearch(q, 'typed')}><span>‘{q}’ 전체 결과 보기</span><span aria-hidden>→</span></button>
      </div>
    );
  }
  if (!recent.length && !keywords.length) return null;

  return (
    <div className={styles.panel}>
      {recent.length > 0 && (
        <section aria-label="최근 검색어">
          <div className={styles.head}>
            <h2>최근 검색어</h2>
            <button type="button" onClick={() => { clearRecentSearches(); setRecent([]); onKeepFocus(); }}>모두 지우기</button>
          </div>
          <ul className={styles.chips}>
            {recent.map((term) => (
              <li key={term} className={styles.recent}>
                <button type="button" onClick={() => onSearch(term, 'recent')}>{term}</button>
                <button type="button" aria-label={`${term} 지우기`} onClick={() => { setRecent(removeRecentSearch(term)); onKeepFocus(); }}>×</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {keywords.length > 0 && (
        <section aria-label="요즘 많이 나온 키워드">
          <div className={styles.head}><h2>요즘 많이 나온 키워드</h2></div>
          <ul className={styles.chips}>
            {keywords.map((term) => <li key={term} className={styles.keyword}><button type="button" onClick={() => onSearch(term, 'keyword')}>{term}</button></li>)}
          </ul>
          <p className={styles.note}>최근 사흘간 기사 제목에 자주 나온 말이에요(검색 순위가 아니에요).</p>
        </section>
      )}
    </div>
  );
}
