import { useCallback, useSyncExternalStore } from 'react';
import { COLLECTION_KEY, addReceipt, parseCollection, removeReceipt, type CollectedReceipt } from './receiptCollection';

// undefined = 아직 저장소를 읽지 않음. 한 번 읽은 뒤에는 같은 배열을 돌려줘 useSyncExternalStore가 반복 렌더하지 않게 한다.
let current: CollectedReceipt[] | undefined;
const EMPTY: CollectedReceipt[] = [];
const listeners = new Set<() => void>();

function read() {
  try { return parseCollection(window.localStorage.getItem(COLLECTION_KEY)); } catch { return EMPTY; }
}
function getSnapshot() {
  if (current === undefined) current = read();
  return current;
}
const getServerSnapshot = () => EMPTY;

function write(next: CollectedReceipt[]) {
  current = next;
  // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)이면 이 탭이 열려 있는 동안만 모은다.
  try { window.localStorage.setItem(COLLECTION_KEY, JSON.stringify(next)); } catch { /* 메모리에만 둔다. */ }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 다른 탭에서 모은 영수증도 이 탭에 바로 보인다.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== COLLECTION_KEY && event.key !== null) return;
    current = read();
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

/** 영수증 수첩 — 이 브라우저에 모은 영수증. collect는 새로 모았을 때만 그 한 장을, 이미 있는 날짜면 null을 돌려준다. */
export function useReceiptCollection() {
  const list = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const collect = useCallback((date: string, headline?: string | null) => {
    const { list: next, added } = addReceipt(getSnapshot(), date, new Date().toISOString(), headline);
    if (added) write(next);
    return added;
  }, []);
  const remove = useCallback((date: string) => write(removeReceipt(getSnapshot(), date)), []);
  return { list, collect, remove };
}
