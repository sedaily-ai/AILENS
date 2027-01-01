import { KEY, DATA, BASE } from './contract.js';
import { CALC } from './calculate.js';
import { today } from './storage.js';

/* 4. 데이터 검사 — 어긋나면 카드를 아예 그리지 않는다. 틀린 답보다 빈자리가 낫다 */
function expiry(c) {
  const d = c.good_until;
  if (c.fixed === true && d == null) return '';
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
    !Number.isFinite(Date.parse(d)) ||
    new Date(d).toISOString().slice(0, 10) !== d
  )
    return 'invalid-date';
  return d < today() ? 'expired' : '';
}
const wrong = (c) =>
  c?.contract !== KEY
    ? 'contract'
    : !CALC[c.calc]
      ? 'calc'
      : !c.ask || [...c.ask].length > 18
        ? 'ask'
        : !c.as_of || !c.basis || !c.source?.length
          ? 'basis'
          : expiry(c);

// CSS와 관측값은 페이지마다 한 번만 읽는다.
const get = (url, as) =>
  fetch(url, { credentials: 'omit' })
    .then((r) => (r.ok ? r[as]() : null))
    .catch(() => null);
let cssOnce = null,
  dataOnce = null;
const styles = () =>
  (cssOnce ||= get(BASE + 'lens-card.css', 'text').then((text) => {
    if (!text) return null;
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      return { sheet };
    } catch {
      return { text };
    } // 옛 Safari는 <style>로 넣는다
  }));
// 정적 파일은 카드 형식만 제공한다. 계산·설명·기준일을 한 관측 쌍으로 함께 갱신한다.
let lastLive;
const cards = () => {
  const live = window.__MYLENS_LIVE__;
  if (live !== lastLive) {
    lastLive = live;
    dataOnce = null;
  }
  return (dataOnce ||= get('/mylens/data/cards', 'json').then(async (d) => {
    if (d?.contract !== DATA || !d.cards || !d.articles) return null;
    const c = d.cards['fx-jpy'];
    if (!c || c.fixed) return d;
    let rate = live?.travel?.yen;
    if (!rate && !live) {
      const row = (await get('/mylens/data/living', 'json'))?.yen;
      const last = row?.series?.at(-1),
        prev = row?.series?.at(-2);
      if (last && prev && last.date === row.observed && last.value === Number(row.value)) {
        rate = { date: last.date, now: last.value, refDate: prev.date, ref: prev.value };
      }
    }
    const valid = (n) => Number.isFinite(n) && n > 0;
    if (
      !rate ||
      !valid(rate.now) ||
      !valid(rate.ref) ||
      !(rate.refDate < rate.date) ||
      rate.date > today() ||
      rate.date < c.as_of ||
      wrong(c)
    ) {
      delete d.cards['fx-jpy'];
      return d;
    }
    const basis = `한국은행 ECOS · ${rate.date} 매매기준율 100엔 ${rate.now.toFixed(2)}원 · 직전 관측일 ${rate.refDate} ${rate.ref.toFixed(2)}원`;
    c.as_of = rate.date;
    if (c.next?.on <= rate.date) delete c.next;
    c.vars = { ...c.vars, now: rate.now, ref: rate.ref };
    c.basis = basis;
    for (const text of Object.values(c.say)) text[1] = basis;
    return d;
  }));
};

// 기존 금액 메모와 함께 보관한다. 저장하지 않은 선택지는 비워 둔다.
export { wrong, styles, cards };
