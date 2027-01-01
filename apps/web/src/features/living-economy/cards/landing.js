import { BANDS, bands } from './contract.js';
import { CALC } from './calculate.js';
import { won } from './format.js';
import { store } from './storage.js';
import { wrong, cards } from './data.js';
import { tripPrefs, tripRange, savedQuote, compareYen, tripButtons } from './travel.js';

const articleLink = (data, article, card) => {
  const tag = data.articles[article],
    path = tag?.article_path;
  if (tag?.card !== card || !/^\/[a-z-]+\/\d{4}\/\d{2}\/\d{2}\/[가-힣A-Za-z0-9-]+$/.test(path)) return null;
  return data.aliases?.[path.split('/').pop()] === article ? 'https://ailens.sedaily.ai' + path : null;
};

// 홈에서는 기사와 같은 계산식과 단위를 유지한다. 조건은 저장 버튼을 눌러야 기록한다.
const land = async (target, topic, q) => {
  const data = await cards();
  if (!data) return;
  const defaults = {
    loan: 'loan-interest',
    fx: 'fx-usd',
    jeonse: 'jeonse-conversion',
    house: 'house-weekly',
    fuel: 'fuel-liter',
    basket: 'basket-fruit',
  };
  const id = q.get('card') || defaults[topic];
  const standaloneYen = id === 'fx-jpy' && !q.has('article');
  const article = standaloneYen
    ? ''
    : q.get('article') || Object.keys(data.articles).find((k) => data.articles[k].card === id);
  const c = data.cards[id];
  if (c?.topic !== topic || wrong(c)) return;
  if (!standaloneYen && (!article || data.articles[article]?.card !== id)) return;
  const x = document.createElement('lens-card');
  x.card = c;
  x.setAttribute('article', article || '');
  // 같은 이력에서 새로고침할 때도 허용한 환전 구간만 복원한다.
  const previous = history.state?.lensFx;
  if (
    topic === 'fx' &&
    !q.has('amount') &&
    !q.has('items') &&
    previous?.card === id &&
    previous.article === article
  ) {
    q.set('amount', String(previous.amount));
  }
  // 주소창에서 목적지를 받지 않는다. 기사 번호와 등록된 경로를 대조한다.
  const explicitEntry = ['topic', 'article', 'card', 'from'].every(
    (k) => q.getAll(k).length === 1 && q.get(k),
  );
  const back = explicitEntry && q.get('from') === 'ailens' ? articleLink(data, article, id) : null;
  const letters = [];
  if (id === 'fx-jpy' && Array.isArray(data.yen_letters?.letters)) {
    for (const row of data.yen_letters.letters) {
      const href = articleLink(data, row.article, id);
      if (!href || href === back || data.articles[row.article].article_path !== row.path) continue;
      letters.push({ title: row.title, date: row.path.split('/').pop().slice(0, 10), href });
      if (letters.length === 3) break;
    }
  }

  x.landing = { value: condition(q, c), back, letters };
  if (id === 'fx-jpy') {
    x.classList.add('travel-hero');
    const trip = tripPrefs(store.last(id));
    x.landing.trip = trip;
    x.tripRange = tripRange(c);
    x.choices = (field) =>
      tripButtons(field, trip, () => x.updateTrip?.(), field !== 'base' || !!x.tripRange);
  }
  if (topic === 'fx') {
    const lensFx = x.landing.value == null ? null : { card: id, article, amount: x.landing.value };
    history.replaceState({ ...history.state, lensFx }, '');
  }
  target.prepend(x);
  return x;
};

function condition(q, c) {
  if (q.has('items') || q.getAll('amount').length !== 1 || c.input.kind !== 'amount') return null;
  const band = bands(c).find((v) => String(v * 10000) === q.get('amount'));
  return band == null ? null : band * 10000;
}

// 홈은 임의의 저장 URL을 쓰지 않고, 공개된 기사 경로를 매번 대조한다.
async function yenHome(article) {
  const row = store.last('fx-jpy');
  if (!row && !article) return {};
  const data = await cards();
  const c = data?.cards?.['fx-jpy'];
  const back = data && article && articleLink(data, article, 'fx-jpy');
  if (!Number.isSafeInteger(row?.mine) || !BANDS.fx.includes(row.mine / 1e4)) return { back };
  const saved = { back, budget: won(row.mine), date: row.on, trip: tripPrefs(row) };
  if (!c || wrong(c) || !bands(c).includes(row.mine / 1e4)) return saved;
  const yen = (rate) => CALC[c.calc](row.mine, { ...c.vars, now: rate }).get;
  const current = yen(c.vars.now);
  return {
    ...saved,
    asOf: c.as_of,
    current,
    previous: savedQuote(row, c, row.mine),
    delta: compareYen(c, row.mine, saved.trip.base),
  };
}
export { land, yenHome };
