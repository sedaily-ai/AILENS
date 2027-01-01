'use client';
import { useCallback, useSyncExternalStore } from 'react';

/** 보관함 지면에 붙이는 '기억' — 한 줄, 함께한 사람, 사진. 지면(DrawerItem)과 따로, 이 브라우저에만 저장한다. */
export interface VaultNote {
  line: string;
  people: string[];
  /** 줄여 둔 사진(data URL). 없으면 지면이 그대로 보인다. */
  photo?: string;
}
export const NOTE_LINE_MAX = 80;
export const NOTE_PEOPLE_MAX = 6;
const KEY = 'lens-vault-notes';
const EMPTY: Record<string, VaultNote> = {};

function parse(raw: string | null): Record<string, VaultNote> {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return EMPTY;
    const out: Record<string, VaultNote> = {};
    for (const [id, note] of Object.entries(value as Record<string, unknown>)) {
      if (!note || typeof note !== 'object') continue;
      const n = note as Record<string, unknown>;
      const people = Array.isArray(n.people) ? n.people.filter((p): p is string => typeof p === 'string').slice(0, NOTE_PEOPLE_MAX) : [];
      out[id] = { line: typeof n.line === 'string' ? n.line.slice(0, NOTE_LINE_MAX) : '', people, photo: typeof n.photo === 'string' ? n.photo : undefined };
    }
    return out;
  } catch { return EMPTY; }
}

let current: Record<string, VaultNote> | undefined;
const listeners = new Set<() => void>();
const get = () => (current === undefined ? (current = parse(window.localStorage.getItem(KEY))) : current);
function set(next: Record<string, VaultNote>) {
  current = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 용량 초과·사생활 보호 모드면 이번 방문 동안만 */ }
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) { current = undefined; listener(); } };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

export function useVaultNotes() {
  const notes = useSyncExternalStore(subscribe, get, () => EMPTY);
  const setNote = useCallback((id: string, note: VaultNote | null) => {
    const next = { ...get() };
    if (!note || (!note.line.trim() && note.people.length === 0 && !note.photo)) delete next[id];
    else next[id] = note;
    set(next);
  }, []);
  return { notes, setNote };
}
