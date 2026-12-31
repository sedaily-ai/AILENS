'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { addRecentSearch } from '@/shared/lib/search/recentSearches';
import { MAX_QUERY_LENGTH } from '@/shared/lib/search/searchIndex';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { HeaderSearchPanel } from './HeaderSearchPanel';
import styles from './HeaderSearch.module.css';

const OPEN_MS = 120; // 스쳐 지나갈 때는 열리지 않게
const CLOSE_MS = 220;

/** 헤더 검색. 돋보기에 마우스를 올리거나 누르면 아래로 창이 열리고, 그 안에 검색창과 최근 검색어·키워드가 함께 있다. 전체 메뉴(SearchOverlay)의 검색과 같은 결과 페이지(/search?q=)로 보낸다. AI 질문은 결과 페이지 오른쪽 창에서 한다. */
export function HeaderSearch() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (next: boolean, delay = 0) => {
    clearTimeout(timer.current);
    if (delay) timer.current = setTimeout(() => setOpen(next), delay);
    else setOpen(next);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    setText('');
    show(false);
  };
  const go = (term: string, from: 'typed' | 'recent' | 'keyword') => {
    const q = term.trim();
    if (!q) return;
    addRecentSearch(q);
    trackEvent('header_search_submit', { from });
    finish();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <form
      role="search"
      className={styles.search}
      data-hover-other
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(true, OPEN_MS); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse' && document.activeElement !== input.current) show(false, CLOSE_MS); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) show(false); }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        flushSync(() => show(false));
        toggle.current?.focus(); // 입력칸이 사라지므로 돋보기로 돌아온다
      }}
      onSubmit={(e) => { e.preventDefault(); go(text, 'typed'); }}
    >
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        aria-label="검색창 열기"
        aria-expanded={open}
        onClick={() => {
          flushSync(() => show(true)); // 입력칸이 나타난 뒤라야 커서를 넣을 수 있다
          input.current?.focus();
        }}
      >
        <Search size={21} strokeWidth={2} aria-hidden />
      </button>
      {open && (
        <div className={styles.panel}>
          <div className={styles.field} onClick={(e) => { if (!(e.target as Element).closest('button')) input.current?.focus(); }}>
            <Search className={styles.icon} size={18} strokeWidth={2.2} aria-hidden />
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_QUERY_LENGTH}
              placeholder="궁금한 이슈를 검색해 보세요"
              aria-label="기사 검색어"
              autoComplete="off"
              enterKeyHint="search"
            />
            <button type="submit" data-fx="own" className={styles.go} disabled={!text.trim()} aria-label="검색"><ArrowRight size={17} strokeWidth={2.4} aria-hidden /></button>
          </div>
          <HeaderSearchPanel q={text.trim()} onSearch={go} onOpenArticle={() => { addRecentSearch(text); finish(); }} onKeepFocus={() => input.current?.focus()} />
        </div>
      )}
    </form>
  );
}
