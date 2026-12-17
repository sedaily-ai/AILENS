import { useCallback, useSyncExternalStore } from 'react';
import { readSoundOn, writeSoundOn } from './printerSound';

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** 발급기 소리 켜짐 여부와 바꾸는 함수. 서버 렌더에서는 켜짐으로 두고 브라우저에서 저장된 값을 읽는다. */
export function useSoundOn() {
  const on = useSyncExternalStore(subscribe, readSoundOn, () => true);
  const set = useCallback((next: boolean) => { writeSoundOn(next); listeners.forEach(listener => listener()); }, []);
  return [on, set] as const;
}
