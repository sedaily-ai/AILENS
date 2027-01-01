import { DATA, USER_PROFILE } from './catalog.js';
import { clone, has, dateKey, maxPins, tiles, tileById, dateParts } from './format.js';

const state = {};
const local = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem('mylens-v4-' + key);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('mylens-v4-' + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};
const FIELD_DEFS = {
  principal: {
    label: '대출 원금 (만원)',
    min: 100,
    max: 1000000,
    step: 1,
    scale: 10000,
  },
  currentRate: {
    label: '현재 적용금리 (연 %)',
    min: 0,
    max: 30,
    step: 0.01,
  },
  compareRate: {
    label: '비교 금리 (연 %)',
    min: 0,
    max: 30,
    step: 0.01,
  },
  targetRate: {
    label: '관심 금리 하단 (연 %)',
    min: 0,
    max: 30,
    step: 0.01,
  },
  rentPrincipal: {
    label: '추가 대출 원금 (만원)',
    min: 0,
    max: 1000000,
    step: 1,
    scale: 10000,
  },
  rentRate: {
    label: '전세대출 금리 (연 %)',
    min: 0,
    max: 30,
    step: 0.01,
  },
  dollars: {
    label: '환전 금액 (USD)',
    min: 0.01,
    max: 10000000,
    step: 0.01,
  },
  exchangeRate: {
    label: '적용 환율 (원/USD)',
    min: 0.01,
    max: 100000,
    step: 0.01,
  },
  referenceExchangeRate: {
    label: '비교 환율 (원/USD)',
    min: 0.01,
    max: 100000,
    step: 0.01,
  },
  exchangeFeeRate: {
    label: '추가 수수료율 (%)',
    min: 0,
    max: 20,
    step: 0.01,
  },
  stockTarget: {
    label: '관심 기준가 (원)',
    min: 1,
    max: 100000000,
    step: 1,
  },
  fuelTarget: {
    label: '휘발유 기준 (원/L)',
    min: 500,
    max: 5000,
    step: 1,
  },
  congestionTarget: {
    label: '혼잡도 기준 (%)',
    min: 50,
    max: 300,
    step: 1,
  },
  parkingTarget: {
    label: '최소 주차 빈자리 (면)',
    min: 1,
    max: 500,
    step: 1,
  },
};
function validNumber(key, value) {
  const def = FIELD_DEFS[key];
  if (!def || typeof value !== 'number' || !Number.isFinite(value)) return false;
  const scale = def.scale || 1;
  const normalized = value / scale;
  const nearest = Math.round((normalized - def.min) / def.step);
  return (
    normalized >= def.min &&
    normalized <= def.max &&
    Math.abs(normalized - def.min - nearest * def.step) < 0.000001
  );
}
function normalizedProfile(input) {
  const source = input && typeof input === 'object' ? input : {};
  const result = clone(USER_PROFILE);
  Object.keys(FIELD_DEFS).forEach((key) => {
    if (key !== 'stockTarget' && validNumber(key, source[key])) result[key] = source[key];
  });
  if (['variable', 'fixed', 'none'].includes(source.loanType)) result.loanType = source.loanType;
  if (source.currency==='JPY' && Number.isInteger(source.yenAmount) && source.yenAmount>0 && source.yenAmount<=1000000000) {
    result.currency='JPY';
    result.yenAmount=source.yenAmount;
  }
  if (typeof source.stockCode === 'string' && has(DATA.stocks, source.stockCode))
    result.stockCode = source.stockCode;
  if (typeof source.district === 'string' && has(DATA.districts, source.district))
    result.district = source.district;
  if (typeof source.housingDistrict === 'string' && has(DATA.housing, source.housingDistrict))
    result.housingDistrict = source.housingDistrict;
  Object.keys(DATA.stocks).forEach((code) => {
    const value = source.stockTargets?.[code];
    result.stockTargets[code] = validNumber('stockTarget', value) ? value : DATA.stocks[code].defaultTarget;
  });
  if (typeof source.benefitsEnabled === 'boolean') result.benefitsEnabled = source.benefitsEnabled;
  if (typeof source.housingEnabled === 'boolean') result.housingEnabled = source.housingEnabled;
  return result;
}
function normalizedPins(input) {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(input.map((id) => (Number.isInteger(id) ? tiles[id]?.id : id)).filter((id) => tileById.has(id))),
  ).slice(0, maxPins);
}
function storedConditions() {
  return local.get('profile43', local.get('profile42', null));
}
state.profile = normalizedProfile(storedConditions());
state.hasConditions = !!storedConditions();
state.homeTiles = tiles;
state.manualTopic = false;
function restorePins() {
  const saved = local.get('pins', null);
  state.pins = normalizedPins(saved);
}
restorePins();
state.selected = DATA.meta.defaultTopic;
state.activeMenu = 'home';
state.currentModels = new Map();
state.todayItems = [];
state.dialogMode = '';
state.dialogParent = null;
state.lastFocus = null;
state.draftPins = [];
state.profileDraft = null;
state.calcDraft = null;
state.calcInputs = {};
state.calcTopic = 'interest';
state.toastTimer = null;
state.dialogToastTimer = null;
state.heroRendered = false;
state.calYear = dateParts(dateKey).year;
state.calMonth = dateParts(dateKey).month - 1;
state.calDay = dateParts(dateKey).day;
state.touchStart = null;
state.onlyPins = false;
state.noticeFilter = 'all';
state.mailRequest = 0;
const account = {
  available: false,
  custom: false,
  me: null,
  server: null,
  sync: null,
  busy: false,
};
export {
  local,
  FIELD_DEFS,
  validNumber,
  normalizedProfile,
  normalizedPins,
  restorePins,
  storedConditions,
  state,
  account,
};
