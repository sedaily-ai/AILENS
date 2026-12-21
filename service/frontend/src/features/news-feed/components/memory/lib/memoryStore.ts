'use client';
import { useCallback, useSyncExternalStore } from 'react';
import { parseDate } from '../../birthday/lib/birthdayModel';
import { parseDraft, parseDrawer, saveToDrawer, type DrawerItem, type MemoryDraft } from './memoryModel';

// 저장소 세 가지 — 모두 이 브라우저 안에만 있다(서버·계정과 묶지 않는다).
//  · 초안(sessionStorage): 입력 화면 → 결과 화면으로 넘기고, 새로고침해도 결과가 남는다. 탭을 닫으면 지워진다.
//  · 내 서랍(localStorage): 저장한 기록. 다시 와서 이어 모으는 것이 목적이라 남는다.
//  · 내 생일·기념일(localStorage): 퀵 칩이 날짜를 채울 수 있게 기억한다. 기념일은 한 개만(스펙 8-5).
const DRAFT_KEY = 'lens-memory-draft';
const DRAWER_KEY = 'lens-memory-drawer';
export const SAVED_DATE_KEYS = { birthday: 'lens-memory-birthday', anniversary: 'lens-memory-anniversary' } as const;
export type SavedDateKind = keyof typeof SAVED_DATE_KEYS;

/** 작은 외부 저장소 — 값을 한 번 읽어 같은 객체를 돌려주고(반복 렌더 방지), 바뀌면 구독자에게 알린다. */
function createStore<T>(read: () => T, empty: T) {
  let current: T | undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => (current === undefined ? (current = read()) : current),
    server: () => empty,
    set(next: T, persist: (value: T) => void) {
      current = next;
      try { persist(next); } catch { /* 저장소를 쓸 수 없으면(사생활 보호 모드·용량 초과) 이번 방문 동안만 */ }
      listeners.forEach(listener => listener());
    },
    refresh() { current = read(); listeners.forEach(listener => listener()); },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

const safe = <T,>(fn: () => T, fallback: T) => { try { return fn(); } catch { return fallback; } };

const draftStore = createStore<MemoryDraft | null>(() => safe(() => parseDraft(window.sessionStorage.getItem(DRAFT_KEY)), null), null);
export function writeDraft(draft: MemoryDraft) {
  draftStore.set(draft, value => window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(value)));
}
export const readDraft = () => draftStore.get();
/** 초안. undefined는 아직 브라우저에서 읽기 전(서버 렌더·하이드레이션), null은 읽어 보니 없음. */
export const useDraft = (): MemoryDraft | null | undefined => useSyncExternalStore(draftStore.subscribe, draftStore.get, () => undefined);

const EMPTY_DRAWER: DrawerItem[] = [];
const drawerStore = createStore<DrawerItem[]>(() => safe(() => parseDrawer(window.localStorage.getItem(DRAWER_KEY)), EMPTY_DRAWER), EMPTY_DRAWER);
const subscribeDrawer = (listener: () => void) => {
  const off = drawerStore.subscribe(listener);
  // 다른 탭에서 저장한 기록도 바로 보인다.
  const onStorage = (event: StorageEvent) => { if (event.key === DRAWER_KEY || event.key === null) drawerStore.refresh(); };
  window.addEventListener('storage', onStorage);
  return () => { off(); window.removeEventListener('storage', onStorage); };
};

/** 내 서랍. save는 새로 저장했을 때 그 기록을, 이미 있는 결과면 null을 돌려준다. */
export function useDrawer() {
  const items = useSyncExternalStore(subscribeDrawer, drawerStore.get, drawerStore.server);
  const save = useCallback((draft: MemoryDraft) => {
    const { items: next, added } = saveToDrawer(drawerStore.get(), draft, new Date().toISOString());
    if (added) drawerStore.set(next, value => window.localStorage.setItem(DRAWER_KEY, JSON.stringify(value)));
    return added;
  }, []);
  const remove = useCallback((id: string) => {
    drawerStore.set(drawerStore.get().filter(item => item.id !== id), value => window.localStorage.setItem(DRAWER_KEY, JSON.stringify(value)));
  }, []);
  return { items, save, remove };
}

// 사람들의 컬렉션에서 '나도 그날 기억나요'를 누른 서랍 — 이 기기에만 기억한다(서버가 생기면 집계로 바꾼다).
const EMPATHY_KEY = 'lens-memory-empathy';
const EMPTY_IDS: readonly string[] = [];
const empathyStore = createStore<readonly string[]>(() => safe(() => {
  const value: unknown = JSON.parse(window.localStorage.getItem(EMPATHY_KEY) ?? '[]');
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, 200) : EMPTY_IDS;
}, EMPTY_IDS), EMPTY_IDS);
export function useEmpathy() {
  const ids = useSyncExternalStore(empathyStore.subscribe, empathyStore.get, empathyStore.server);
  const toggle = useCallback((id: string) => {
    const current = empathyStore.get();
    const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
    empathyStore.set(next, value => window.localStorage.setItem(EMPATHY_KEY, JSON.stringify(value)));
  }, []);
  return { ids, toggle };
}

/** 퀵 칩에 쓰는 내 생일·기념일. 값은 YYYY-MM-DD이고 검증을 통과한 것만 쓴다. */
export const parseSavedDate = (raw: string | null) => (raw && parseDate(raw) ? raw : null);

const savedStores = {
  birthday: createStore<string | null>(() => safe(() => parseSavedDate(window.localStorage.getItem(SAVED_DATE_KEYS.birthday)), null), null),
  anniversary: createStore<string | null>(() => safe(() => parseSavedDate(window.localStorage.getItem(SAVED_DATE_KEYS.anniversary)), null), null),
};
export function useSavedDate(kind: SavedDateKind) {
  const store = savedStores[kind];
  const value = useSyncExternalStore(store.subscribe, store.get, store.server);
  const set = useCallback((next: string | null) => {
    store.set(next, v => { if (v) window.localStorage.setItem(SAVED_DATE_KEYS[kind], v); else window.localStorage.removeItem(SAVED_DATE_KEYS[kind]); });
  }, [store, kind]);
  return [value, set] as const;
}
