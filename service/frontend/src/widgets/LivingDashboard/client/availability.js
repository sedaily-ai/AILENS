import { DATA } from './catalog.js';
import { LIVE, LIVE_ON, townCache } from './observations.js';
import { esc } from './format.js';
import { state } from './state.js';
import { townReading } from './observationsView.js';

function tileState(id) {
  if (!LIVE_ON) return 'pending';
  const s = LIVE.states[id] || 'pending';
  if (s !== 'live') return 'pending';
  if (id === 'commute' || id === 'parking') {
    const t = townCache[state.profile.district];
    if (!t || t.pending || t.error) return 'pending';
    return (id === 'commute' ? t.crowd : t.parking) ? 'live' : 'pending';
  }
  if (id === 'fuel') {
    const t = townCache[state.profile.district];
    if (!t || t.pending || t.error) return 'pending';
    return t.fuel ? 'live' : 'pending';
  }
  if (id === 'disclosure') {
    const st = DATA.stocks[state.profile.stockCode];
    return st && st.filings ? 'live' : 'pending';
  }
  if (id === 'housing') {
    const h = DATA.housing[state.profile.housingDistrict];
    return h && h.deposit != null ? 'live' : 'pending';
  }
  return 'live';
}
function exTag(id) {
  const s = tileState(id);
  return s === 'pending' ? '자료 미확인 · ' : '';
}

function splitCaption(full) {
  const parts = String(full).split(' · ');
  let head = parts[0],
    i = 1;
  while (i < parts.length && (head + ' · ' + parts[i]).length <= 24) {
    head += ' · ' + parts[i];
    i++;
  }
  return [head, parts.slice(i).join(' · ')];
}
function briefNotice(model) {
  if (!LIVE_ON) return `${badge(false)}<span>자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</span>`;
  const s = tileState(model.id),
    S = LIVE.src[model.id];
  if (model.townStamp)
    return `${badge(false, model.id)} <span><strong>${model.stale ? '마지막 정상값' : '수집 정보'}</strong> · ${esc(S?.name || '공식 자료')} · ${esc(model.townStamp)}</span>`;
  if (s === 'live')
    return `${badge(false, model.id)} <span>${esc(S ? S.name : '공식 자료')}${S ? ' · 기준 ' + esc(S.basis) : ''}. 투자·거래 시 참고용으로만 활용하세요.</span>`;
  return `${badge(false, model.id)} <span>현재 이 항목의 관측값을 확인할 수 없습니다.</span>`;
}
function badge(calc = false, id = '') {
  const s = id ? tileState(id) : LIVE_ON ? 'live' : 'pending';
  const one = (cls, text) => `<span class="kind ${cls}">${text}</span>`;
  if (id && townReading(id, state.profile.district)?.stale) return one('pending', '갱신 중');
  if (calc) return one('calc', '계산') + (LIVE_ON && id && s === 'live' ? ' ' + one('live', '실데이터') : '');
  return s === 'live' ? one('live', '실데이터') : one('pending', '자료 미확인');
}
function statusLegend() {
  return Object.entries(DATA.statuses)
    .map(
      ([id, status]) =>
        `<span class="legend-item"><span class="status-dot ${id}"></span>${esc(status.label)}</span>`,
    )
    .join('');
}
export { tileState, exTag, splitCaption, briefNotice, badge, statusLegend };
