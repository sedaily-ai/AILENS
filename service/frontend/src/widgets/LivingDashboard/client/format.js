import { root } from './scope.js';
import { DATA } from './catalog.js';

function stampLabel(iso) {
  return iso
    ? String(iso).slice(5, 10).replace('-', '/').replace(/^0/, '') + ' ' + String(iso).slice(11, 16)
    : '';
}
const $ = (id) => root.getElementById(id);
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  );
const clone = (value) => JSON.parse(JSON.stringify(value));
const pad = (value) => String(value).padStart(2, '0');
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollBehavior = reducedMotion ? 'auto' : 'smooth';
const dateKey = DATA.meta.asOf.slice(0, 10);
const timeKey = DATA.meta.asOf.slice(11, 16);
const maxPins = DATA.meta.maxPins;
const weekNames = ['일', '월', '화', '수', '목', '금', '토'];
const tiles = DATA.tiles.slice().sort((a, b) => a.slot - b.slot);
const tileById = new Map(tiles.map((t) => [t.id, t]));
const eventById = new Map(DATA.events.map((e) => [e.id, e]));
const menuById = new Map(DATA.menus.map((m) => [m.id, m]));
const calcIds = ['interest', 'housing', 'market'];
const calcNames = {
  interest: '대출 이자',
  housing: '전세 추가 대출',
  market: '환율·환전',
};
const numberFormatter = new Intl.NumberFormat('ko-KR', {
  maximumFractionDigits: 2,
});
const rateFormatter = new Intl.NumberFormat('ko-KR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const num = (value) =>
  Number.isFinite(Number(value)) ? numberFormatter.format(Number(value)).replace(/^-/, '−') : '—';
const rate = (value) => rateFormatter.format(Number(value)).replace(/^-/, '−');
const signed = (value) => (value > 0 ? '+' : '') + num(value);
const round = (value, decimals = 2) => {
  const unit = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * unit) / unit;
};
const won = (value) => num(value) + '원';
const absWon = (value) => won(Math.abs(value));
const changeWord = (delta, increase = '상승', decrease = '하락') =>
  delta > 0 ? increase : delta < 0 ? decrease : '변동 없음';
const tone = (value) => (value < 0 ? 'down' : value > 0 ? 'up' : '');
function money(value) {
  const absolute = Math.abs(Math.round(value));
  const eok = Math.floor(absolute / 100000000);
  const man = Math.floor((absolute % 100000000) / 10000);
  const rest = absolute % 10000;
  const parts = [];
  if (eok) parts.push(num(eok) + '억');
  if (man) parts.push(num(man) + '만');
  if (rest) parts.push(num(rest));
  return (value < 0 ? '−' : '') + (parts.join(' ') || '0') + '원';
}
function dateParts(key) {
  const [year, month, day] = key.slice(0, 10).split('-').map(Number);
  return {
    year,
    month,
    day,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
  };
}
function formatDate(key, mode = 'short') {
  const d = dateParts(key);
  if (mode === 'full') return `${d.year}년 ${d.month}월 ${d.day}일`;
  if (mode === 'numeric') return `${d.year}. ${pad(d.month)}. ${pad(d.day)}.`;
  if (mode === 'weekday') return `${d.month}월 ${d.day}일 ${weekNames[d.weekday]}요일`;
  if (mode === 'compact') return `${pad(d.month)}.${pad(d.day)}`;
  return `${d.month}월 ${d.day}일`;
}
function daysBetween(from, to) {
  const a = Date.parse(from.slice(0, 10) + 'T00:00:00Z');
  const b = Date.parse(to.slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}
function dDay(days) {
  return days === 0 ? 'D-day' : days > 0 ? 'D-' + days : 'D+' + Math.abs(days);
}
function nextDate(key) {
  const date = new Date(key + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
function isoDate(year, month, day) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}
function actualKSTDate() {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
function downloadDateFloor() {
  const actual = actualKSTDate();
  return actual > dateKey ? actual : dateKey;
}
function isEligibleEvent(event) {
  return Boolean(event && /^\d{4}-\d{2}-\d{2}$/.test(event.date) && event.date >= downloadDateFloor());
}
function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}
function searchUrl(query, source = 'sedaily') {
  const provider = DATA.providers[source] || DATA.providers.sedaily;
  return safeUrl((provider.searchUrl || provider.url).replace(/\{query\}/g, encodeURIComponent(query)));
}
function interpolate(template, values) {
  return String(template ?? '').replace(/\{([A-Za-z0-9_]+)\}/g, (_, key) => {
    return has(values, key) ? String(values[key]) : '—';
  });
}
export {
  stampLabel,
  $,
  esc,
  clone,
  pad,
  has,
  reducedMotion,
  scrollBehavior,
  dateKey,
  timeKey,
  maxPins,
  weekNames,
  tiles,
  tileById,
  eventById,
  menuById,
  calcIds,
  calcNames,
  num,
  rate,
  signed,
  round,
  won,
  absWon,
  changeWord,
  tone,
  money,
  dateParts,
  formatDate,
  daysBetween,
  dDay,
  nextDate,
  isoDate,
  actualKSTDate,
  downloadDateFloor,
  isEligibleEvent,
  safeUrl,
  searchUrl,
  interpolate,
};
