'use client';
import { useSyncExternalStore } from 'react';
import type { InterestId, RegionId, TeamId } from '../data/curations';

/** 큐레이션 취향(로그인 없이 이 기기에만 저장). */
export interface CurationProfile {
  interests: InterestId[];
  /** 예전에 저장한 출생연도. 이제는 묻지 않는다. */
  born: number | null;
  /** 검색 연도. 이 해와 가까운 이야기를 앞에 둔다. */
  year?: number | null;
  home: RegionId | null;
  team: TeamId | null;
}
const KEY = 'lens-curation-profile';
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: CurationProfile | null } = { raw: null, value: null };

function read(): CurationProfile | null {
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.value;
  let value: CurationProfile | null = null;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as CurationProfile).interests)) value = parsed as CurationProfile;
  } catch { value = null; }
  cache = { raw, value };
  return value;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener); };
}
export function saveCurationProfile(profile: CurationProfile | null) {
  if (profile) window.localStorage.setItem(KEY, JSON.stringify(profile)); else window.localStorage.removeItem(KEY);
  listeners.forEach(listener => listener());
}
export function useCurationProfile() {
  return useSyncExternalStore(subscribe, read, () => null);
}
