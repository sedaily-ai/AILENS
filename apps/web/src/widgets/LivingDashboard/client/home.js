import { art } from '../topicArt.js';
import { $, dateKey, esc, formatDate } from './format.js';
import { icon } from './icons.js';
import { exTag } from './availability.js';
import { resolveTile } from './context.js';
import { root, onMetrics } from './scope.js';
import { state, local } from './state.js';
import { DATA } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { calculateState, usesMyConditions } from './ranking.js';

const artwork = (name) => `<svg viewBox="0 0 40 40" aria-hidden="true" class="topic-art">${art[name]}</svg>`;

export function setupHome() {
  $('homeDate').textContent = LIVE_ON ? formatDate(dateKey, 'weekday') : '';
  if (LIVE_ON) $('homeDate').dateTime = dateKey;
}

function artFor(model) {
  return ({ benefits: 'tax', weekly: 'calendar', market: 'exchange' })[model.id] || model.menu;
}

export function renderToday(actionHTML) {
  const personal = usesMyConditions();
  $('profileHint').textContent = personal ? '내 조건' : '조건 설정';
  const loan = { variable: '변동금리', fixed: '고정금리' }[state.profile.loanType] || '대출 없음';
  $('profileSummary').textContent = [personal ? '' : '기본값', loan, state.profile.district].filter(Boolean).join(' · ');
  $('agentRows').innerHTML = state.todayItems.map((item, index) => {
    const model = resolveTile(item.id);
    const event = item.eventId ? ` data-event="${esc(item.eventId)}"` : '';
    const detail = item.kind === 'schedule' ? 'event' : 'detail';
    const quick = actionHTML(item.action, model, { quick: true, label: item.label, eventId: item.eventId });
    const today = item.kind === 'deadline' && model.event?.days === 0;
    const reason = exTag(item.id) + (today ? '대상과 세부 일정 확인하기' : item.reason);
    const title = today ? model.event.title : item.text;
    const label = today ? '오늘 마감' : item.kind === 'change' ? model.name : item.tag;
    if (index === 0) {
      return `<div class="daily-lead">
        <button class="lead-copy" data-do="${detail}" data-id="${item.id}"${event}>
          <span class="lead-label">${esc(label)}</span>
          <strong>${esc(title)} ${icon('right')}</strong><span>${esc(reason)}</span>
        </button>${quick}
      </div>`;
    }
    return `<div class="daily-row">
      <button data-do="${detail}" data-id="${item.id}"${event}>
        ${artwork(artFor(model))}<span><strong>${esc(item.text)}</strong><small>${esc(reason)}</small></span>
      </button>${quick}
    </div>`;
  }).join('') || `<div class="daily-empty">${LIVE_ON ? '새로 확인된 변화가 없어요.' : '자료가 연결되면 오늘의 변화를 보여 드려요.'}</div>`;
}

export function renderInterests() {
  const {district,housingDistrict,principal,currentRate,loanType} = state.profile;
  const grocery = local.get('groceries',null);
  const mode = local.get('housing-mode', 'sale');
  onMetrics?.(Array.from(state.currentModels.values(), homeMetric), {
    previewTown,articles:LIVE?.articles?.items,
    companies:LIVE?.stocks,coverage:LIVE?.dartCoverage,
    stockCode:state.profile.stockCode,stockMetric:local.get('stock-metric',null),
    currency:state.profile.currency ?? "USD",yenAmount:state.profile.yenAmount,
    dollars:state.profile.dollars,exchangeFeeRate:state.profile.exchangeFeeRate,fx:LIVE?.market,
    groceries:LIVE?.basket?.items?.map(item=>({...item,id:[item.itemCode,item.kindCode,item.rankCode,item.unit].join('-')})),
    basket:grocery?.basket ?? (grocery?.product ? {[grocery.product]:grocery.quantity} : undefined),
    townMetric:local.get('town-metric','fuel'),
    mortgage:LIVE?.interest,
    areas:LIVE_ON ? DATA.housing : {},
    places:Object.fromEntries(Object.entries(DATA.districts).map(([name,item])=>[name,item.place])),
    district,housingDistrict,principal,currentRate,loanType,
    mode:['rent','loan'].includes(mode) ? mode : 'sale',
    districts:Object.keys(DATA.districts).sort(),
    housingDistricts:Object.keys(DATA.housing).sort(),
    housing:LIVE_ON ? DATA.housing[housingDistrict] : undefined,
  });
}

function homeMetric(model) {
  return {
    id: model.id,
    label: model.pinLabel || model.name,
    value: model.pinValue || '확인 전',
    basis: model.pinBasis || model.caption || '',
    tone: model.pinTone,
    icon: artFor(model),
    rank: state.pins.indexOf(model.id),
    reading: model.stale ? undefined : model.reading,
  };
}

function previewTown(district,update) {
  const refresh = () => {
    const {models} = calculateState({...state.profile,district});
    update(['fuel','commute','parking'].map(id=>homeMetric(models.get(id))));
  };
  const changed = event => {
    if (event.detail===district) refresh();
  };
  root.addEventListener('townchange',changed);
  refresh();
  return ()=>root.removeEventListener('townchange',changed);
}
