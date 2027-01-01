import { useSyncExternalStore } from 'react';

// 현장 스탬프 — 날짜별로 찍은 핀 목록. 이 브라우저에만 저장한다(서버·계정과 묶지 않는다).
const KEY = 'lens-memory-street-stamps';
type Book = Record<string, string[]>;
const EMPTY: string[] = [];
let cache: Book | null = null;
const listeners = new Set<() => void>();

function read(): Book {
  if (cache) return cache;
  try { const raw = window.localStorage.getItem(KEY); cache = raw ? (JSON.parse(raw) as Book) : {}; } catch { cache = {}; }
  return cache;
}
const subscribe = (callback: () => void) => { listeners.add(callback); return () => { listeners.delete(callback); }; };

export function stampSpot(date: string, id: string) {
  const book = read();
  if ((book[date] ?? EMPTY).includes(id)) return;
  cache = { ...book, [date]: [...(book[date] ?? EMPTY), id] };
  try { window.localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* 저장소를 쓸 수 없으면 이번 방문 동안만 */ }
  listeners.forEach(listener => listener());
}

/** 그 날짜에 찍은 핀 id 목록. 서버 렌더에서는 비어 있다. */
export const useStreetStamps = (date: string): readonly string[] => useSyncExternalStore(subscribe, () => read()[date] ?? EMPTY, () => EMPTY);
