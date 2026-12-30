import { cents, CALC } from './calculate.js';
import { el } from './format.js';

const tripChoices = {
  days: [3, 5, 7],
  base: ['전 영업일', '1년 최저', '1년 최고'],
  stage: ['출국 전', '현지', '공항'],
};
function tripPrefs(row) {
  return Object.fromEntries(
    Object.entries(tripChoices)
      .filter(([field, options]) => options.includes(row?.trip?.[field]))
      .map(([field]) => [field, row.trip[field]]),
  );
}
function tripRange(c) {
  const rate = window.__MYLENS_LIVE__?.travel?.yen;
  const r = rate?.range;
  return rate?.date === c.as_of &&
    rate.now === c.vars.now &&
    Number.isFinite(r?.min) &&
    Number.isFinite(r.max) &&
    r.min > 0 &&
    r.max > r.min &&
    r.min <= rate.now &&
    rate.now <= r.max &&
    Number.isFinite(r.position) &&
    r.position >= 0 &&
    r.position <= 100
    ? r
    : null;
}
// 기준일이 바뀌어도 이전 메모의 관측값을 새 환율로 덮어쓰지 않는다.
function savedQuote(row, c, mine) {
  if (
    !row ||
    row.mine !== mine ||
    !Number.isFinite(row.rate) ||
    !Number.isSafeInteger(cents(row.rate)) ||
    cents(row.rate) <= 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(row.as_of) ||
    row.as_of >= c.as_of ||
    !Number.isFinite(Date.parse(row.as_of)) ||
    new Date(row.as_of).toISOString().slice(0, 10) !== row.as_of
  )
    return null;
  const received = (price) => CALC[c.calc](mine, { ...c.vars, now: price }).get;
  const delta = received(c.vars.now) - received(row.rate);
  return { date: row.as_of, rate: row.rate, delta };
}
function compareYen(c, mine, base, row) {
  if (base === '저장 당시') return savedQuote(row, c, mine)?.delta ?? null;
  const r = tripRange(c);
  const i = tripChoices.base.indexOf(base);
  if (i > 0 && !r) return null;
  const ref = i === 1 ? r.min : i === 2 ? r.max : c.vars.ref;
  return CALC[c.calc](mine, c.vars).get - CALC[c.calc](mine, { ...c.vars, now: ref }).get;
}
function tripButtons(field, trip, render, enabled = true) {
  const group = el('div', 'trip-options');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', { days: '여행 일수', base: '비교 기준', stage: '여행 단계' }[field]);
  for (const value of tripChoices[field]) {
    const button = el('button', '', field === 'days' ? value + '일' : value);
    button.type = 'button';
    button.disabled = !enabled && value !== tripChoices.base[0];
    button.setAttribute('aria-pressed', String(trip[field] === value));
    button.onclick = () => {
      if (trip[field] === value) delete trip[field];
      else trip[field] = value;
      for (const child of group.children)
        child.setAttribute('aria-pressed', String(child === button && trip[field] === value));
      render();
    };
    group.append(button);
  }
  return group;
}

export { tripChoices, tripPrefs, tripRange, savedQuote, compareYen, tripButtons };
