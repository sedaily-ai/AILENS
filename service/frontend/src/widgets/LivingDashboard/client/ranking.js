import { DATA } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { tileState } from './availability.js';
import { timeKey, tiles, tileById, eventById, formatDate, interpolate } from './format.js';
import { local, state, account } from './state.js';
import { groupTiles, contextValues, resolveEvent, eventForTile } from './context.js';
import { calculation } from './calculators.js';
import { townReading, applyTownStamp, pendingCase } from './observationsView.js';
import { LIVE_CASES } from './indicators.js';

function makeTileModel(tile, context) {
  const v = Object.assign({}, contextValues(context), tile.values);
  const event = eventForTile(tile, context);
  const rules = DATA.rules;
  const model = Object.assign({}, tile, {
    event,
    values: v,
    time: timeKey,
    score: 0,
    crossing: false,
    eligible: true,
    change: null,
    status: 'safe',
    valueTone: '',
    pinTone: '',
    newsQuery: interpolate(tile.newsQuery, v),
    calcResult: tile.calc ? calculation(tile.id, context) : null,
  });
  const setDisplay = (heroLabel, heroNumber, caption, value, delta, pinLabel, pinValue) => {
    Object.assign(model, {
      heroLabel,
      heroNumber,
      caption,
      value,
      delta,
      pinLabel,
      pinValue,
    });
  };
  const setReport = (metrics, condition, comparison, detail, tip) => {
    Object.assign(model, {
      metrics,
      condition,
      comparison,
      detail,
      tip,
    });
  };
  const setChange = (score, crossing, text, reason, action, label) => {
    model.crossing = crossing;
    model.score =
      score + (crossing ? rules.crossingBonus : 0) + (state.pins.includes(tile.id) ? rules.pinBonus : 0);
    model.change = {
      text,
      reason,
      action,
      label,
      tag: crossing ? '기준선' : '변화',
    };
  };
  if (
    LIVE_ON &&
    LIVE_CASES[tile.id] &&
    (LIVE.states[tile.id] === 'live' || (tile.id === 'housing' && LIVE.housing?.[context.housingDistrict]))
  ) {
    LIVE_CASES[tile.id](model, v, context, {
      setDisplay,
      setReport,
      setChange,
      rules,
    });
    const reading = townReading(tile.id, context.district);
    if (reading) applyTownStamp(model, reading);
    return model;
  }
  {
    const H = {
      setDisplay,
      setReport,
      setChange,
      rules,
    };
    if (LIVE_ON && LIVE_CASES[tile.id] && tile.id === 'basket') {
      LIVE_CASES.basket(model, v, context, H);
      return model;
    }
    const SRC = {
      interest: '한국은행 ECOS·금융감독원',
      basket: '한국농수산식품유통공사 KAMIS',
      market: '한국은행 ECOS',
      benefits: '법정 납기',
      stock: 'OpenDART',
      profitability: 'OpenDART',
      disclosure: 'OpenDART',
      weekly: '한국은행·미국 연방준비제도 공식 일정',
      commute: '서울 열린데이터광장',
      parking: '서울 열린데이터광장',
      fuel: '한국석유공사 오피넷',
      housing: '서울 열린데이터광장 실거래',
    };
    pendingCase(
      model,
      H,
      tile.name,
      LIVE_ON ? (SRC[tile.id] || '공식 자료') + ' 연결 전' : '실데이터를 불러오지 못했습니다',
      SRC[tile.id] || '공식 자료',
    );
    return model;
  }
}
function buildModels(context) {
  return new Map(tiles.map((tile) => [tile.id, makeTileModel(tile, context)]));
}
function selectTodayItems(models, context) {
  const changes = Array.from(models.values())
    .filter((model) => model.eligible && model.change)
    .sort((a, b) => b.score - a.score || a.slot - b.slot);
  const results = changes.slice(0, DATA.meta.maxChanges).map((model) => ({
    id: model.id,
    kind: 'change',
    ...model.change,
  }));
  const deadlines = Array.from(models.values())
    .filter((model) => {
      if (!model.event?.real || model.event.kind !== 'deadline') return false;
      if (model.event.days < 0 || model.event.days > DATA.meta.deadlineWindow) return false;
      if (model.id === 'benefits' && !context.benefitsEnabled) return false;
      if (model.id === 'housing' && !context.housingEnabled) return false;
      return true;
    })
    .sort((a, b) => a.event.days - b.event.days || a.slot - b.slot);
  if (deadlines.length) {
    const model = deadlines[0];
    const deadline = {
      id: model.id,
      kind: 'deadline',
      tag: '마감',
      text: `${model.event.title} ${model.event.dday}`,
      reason: `${formatDate(model.event.date)}까지 · 자격 확인`,
      action: 'chooseEvent',
      label: '일정 추가',
      eventId: model.event.id,
    };
    if (model.event.days <= 1) results.unshift(deadline);
    else results.push(deadline);
  } else {
    const event = resolveEvent(eventById.get('bankRates'), context);
    if (event?.real && event.days >= 0 && context.loanType === 'variable')
      results.push({
        id: 'interest',
        kind: 'schedule',
        tag: '일정',
        text: `${event.title} 점검 ${event.dday}`,
        reason: `${formatDate(event.date)} · 비교 금리 확인`,
        action: 'chooseEvent',
        label: '일정 추가',
        eventId: event.id,
      });
  }
  return results.slice(0, DATA.meta.maxChanges + DATA.meta.maxDeadlines);
}
function calculateState(context) {
  const models = buildModels(context);
  const items = selectTodayItems(models, context);
  const attention = new Set(items.map((item) => item.id));
  const deadlines = new Set(items.filter((item) => item.kind === 'deadline').map((item) => item.id));
  models.forEach((model) => {
    if (deadlines.has(model.id) || (model.id === 'stock' && model.crossing)) {
      model.status = 'alert';
    } else if (attention.has(model.id) || (model.crossing && model.eligible)) {
      model.status = 'watch';
    } else {
      model.status = 'safe';
    }
  });
  return {
    models,
    items,
  };
}
function usesMyConditions() {
  return state.hasConditions || !!(account.me && account.server && account.sync === null);
}
function rankHome(models, items) {
  if (!LIVE_ON) return tiles;
  const order = new Set();
  const add = (id) => {
    const model = models.get(id);
    if (!model || model.stale || !model.eligible || tileState(id) !== 'live' || model.calcResult?.pending)
      return;
    if (id === 'interest' && state.profile.loanType !== 'variable') return;
    if (
      (id === 'benefits' && !state.profile.benefitsEnabled) ||
      (id === 'housing' && !state.profile.housingEnabled)
    )
      return;
    if (['확인 전', '확인 중', '자료 미확인'].includes(model.heroNumber)) return;
    order.add(id);
  };
  for (const item of items)
    if (item.kind === 'deadline' && models.get(item.id)?.event?.days <= 1) add(item.id);
  for (const item of items) if (models.get(item.id)?.crossing) add(item.id);
  if (local.get('pins', null) !== null) state.pins.forEach(add);
  for (const item of items) if (item.kind !== 'schedule') add(item.id);
  if (usesMyConditions())
    ['stock', 'interest', 'commute', 'parking', 'fuel', 'housing', 'disclosure'].forEach(add);
  else ['benefits', 'weekly', 'basket', 'stock'].forEach(add);
  tiles.forEach((tile) => add(tile.id));
  if (!order.size) return tiles;
  return [...Array.from(order, (id) => tileById.get(id)), ...tiles.filter((tile) => !order.has(tile.id))];
}
function recalculate() {
  const result = calculateState(state.profile);
  state.currentModels = result.models;
  state.todayItems = result.items;
  state.homeTiles = rankHome(state.currentModels, state.todayItems);
  if (state.radarFilter === 'pinned' && !state.pins.length) state.radarFilter = 'all';
  if (state.activeMenu === 'home') {
    const list = groupTiles();
    if (!state.manualTopic || !list.some((tile) => tile.id === state.selected)) {
      state.selected =
        state.radarFilter === 'all' && state.homeTiles === tiles ? DATA.meta.defaultTopic : list[0].id;
    }
  }
}
export { calculateState, usesMyConditions, recalculate };
