const me = document.currentScript;

const KEY = 'lens-card.v1',
  DATA = 'lens-card-data.v1',
  MAX = 50,
  DAYS = 365;
const BASE = new URL('.', (me && me.src) || new URL('/mylens/embed/', location.origin)).href;
const HOME = (me && me.dataset.home) || new URL('/mylens', location.origin).href;

// 만 원 단위의 공개 구간. 기사와 홈에서 같은 허용 목록을 사용한다.
const BANDS = {
  loan: [10000, 30000, 50000],
  jeonse: [10000, 20000, 30000],
  house: [50000, 100000, 200000],
  fx: [50, 100, 200],
  fuel: [3, 5, 10],
};
const bands = (c) => (BANDS[c.topic] || []).filter((v) => v >= c.input.min && v <= c.input.max);
const sources = new Set(['ailens', 'sedaily', 'embed']);

export { me, KEY, DATA, MAX, DAYS, BASE, HOME, BANDS, bands, sources };
