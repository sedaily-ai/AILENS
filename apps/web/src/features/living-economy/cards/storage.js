import { KEY, MAX, DAYS } from './contract.js';

/* 3. 이 기기의 기록 — 이 쪽을 연 사이트의 localStorage에만 남는다. 50건까지, 1년 뒤 지운다 */
const today = (back = 0) => new Date(Date.now() + 324e5 - back * 864e5).toISOString().slice(0, 10); // 한국 날짜
const store = {
  all() {
    try {
      const w = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(w?.items) ? w.items : null;
    } catch {
      return null;
    }
  },
  read() {
    return (store.all() || []).filter((i) => i?.on >= today(DAYS));
  },
  write(items) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ contract: KEY, items: items.slice(-MAX) }));
      return true;
    } catch {
      return false;
    }
  },
  rest: (card, as_of) => store.read().filter((i) => i.card !== card || i.as_of !== as_of),
  last: (card) =>
    store
      .read()
      .filter((i) => i.card === card)
      .at(-1),
  prune() {
    // 1년 지난 기록은 읽을 때 빼는 데서 그치지 않고 저장소에서도 지운다
    const all = store.all();
    if (!all) return;
    const live = all.filter((i) => i?.on >= today(DAYS));
    if (live.length === all.length) return;
    try {
      if (live.length) store.write(live);
      else localStorage.removeItem(KEY);
    } catch {
      /* 저장이 막힌 브라우저 */
    }
  },
};
store.prune();

export { today, store };
