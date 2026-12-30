'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { addRecentSearch } from '@/shared/lib/search/recentSearches';
import { MAX_QUERY_LENGTH } from '@/shared/lib/search/searchIndex';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { HeaderSearchPanel } from './HeaderSearchPanel';
import styles from './HeaderSearch.module.css';

const OPEN_MS = 120; // 스쳐 지나갈 때는 열리지 않게
const CLOSE_MS = 220;

/** 헤더 검색창. 전체 메뉴(SearchOverlay)의 검색과 같은 결과 페이지(/search?q=)로 보낸다. AI 질문은 결과 페이지 오른쪽 창에서 한다. */
export function HeaderSearch() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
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
    input.current?.blur();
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
      onKeyDown={(e) => { if (e.key === 'Escape') show(false); }}
      onSubmit={(e) => { e.preventDefault(); go(text, 'typed'); }}
    >
      <Search className={styles.icon} size={18} strokeWidth={2.2} aria-hidden />
      <input
        ref={input}
        value={text}
        onChange={(e) => { setText(e.target.value); show(true); }}
        onFocus={() => show(true)}
        maxLength={MAX_QUERY_LENGTH}
        placeholder="궁금한 이슈를 검색해 보세요"
        aria-label="기사 검색어"
        autoComplete="off"
        enterKeyHint="search"
      />
      <button type="submit" data-fx="own" className={styles.go} disabled={!text.trim()} aria-label="검색"><ArrowRight size={17} strokeWidth={2.4} aria-hidden /></button>
      {open && <HeaderSearchPanel q={text.trim()} onSearch={go} onOpenArticle={() => { addRecentSearch(text); finish(); }} onKeepFocus={() => input.current?.focus()} />}
    </form>
  );
}
