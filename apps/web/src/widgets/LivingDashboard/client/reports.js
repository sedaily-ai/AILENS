import { LIVE_ON } from './observations.js';
import { briefNotice } from './availability.js';
import { refreshTown } from './town.js';
import { esc, dateKey, tileById, formatDate } from './format.js';
import { icon, pic } from './icons.js';
import { state } from './state.js';
import { resolveTile } from './context.js';
import { showToast } from './appearance.js';
import { selectTopic } from './navigation.js';
import { openDialog } from './dialog.js';
import {
  metricsHTML,
  nextActionsHTML,
  extraNoticeHTML,
  reportLinks,
  detailNewsHTML,
} from './reportFields.js';
import { openCalculator } from './calculatorForm.js';

function openBrief(id = state.selected) {
  const model = resolveTile(id);
  if (!model) return;
  if (model.calc) {
    openCalculator(id);
    return;
  }
  if (state.selected !== id || state.activeMenu === 'calendar') selectTopic(id);
  const isPinned = state.pins.includes(id);
  const editable = ['stock', 'benefits', 'disclosure', 'commute', 'parking', 'fuel'].includes(id);
  const body = `
    <div class="dialog-topic">
      ${pic(id, 'large')}
      <div>
        <h3>${esc(model.heroLabel)} <br><b>${esc(model.heroNumber)}</b></h3>
        <p>${esc(model.caption)}${!LIVE_ON || ['commute', 'parking', 'fuel'].includes(model.id) ? '' : ` · ${formatDate(dateKey, 'numeric')} ${esc(model.time)}`}</p>
      </div>
    </div>
    <div class="report-source">${briefNotice(model)}</div>
    ${metricsHTML(model.metrics)}
    <details class="reading-details">
      <summary>비교 기준과 내 조건</summary>
      <div class="condition-box">
      ${icon('target')}
      <div>
        <strong>${esc(model.condition)}</strong>
        <p>${esc(model.comparison)}</p>
        <p>${esc(model.delta)}</p>
      </div>
      ${editable ? `<button class="text-button accent" data-do="profile" data-id="${id}">수정</button>` : ''}
    </div>
    </details>
    <div class="brief-text">
      <h3>무엇이 달라졌나요?</h3>
      <p>${esc(model.detail)}</p>
    </div>
    <div class="brief-tip">
      <strong>${icon('checkcircle')}오늘 확인할 것</strong>
      <p>${esc(model.tip)}</p>
    </div>
    ${extraNoticeHTML(id)}
    ${nextActionsHTML(model, false)}
    ${reportLinks(model)}
    <p class="source-note">${esc(model.sourceNote)}</p>
    ${detailNewsHTML(model)}
    <div class="brief-links">
      <button class="text-button" data-do="briefPin" data-id="${id}">${icon('star', isPinned ? 'filled' : '')}${isPinned ? '관심 지표에서 삭제' : '관심 지표에 추가'}</button>
      <button class="text-button" data-do="related">관련 뉴스 전체 보기 ${icon('arrow')}</button>
    </div>`;
  openDialog(`${model.name} 보고서`, body, 'brief', nextActionsHTML(model), true);
}
function openTopic(id) {
  if (!tileById.has(id)) return;
  state.dialogParent = null;
  selectTopic(id);
  if (resolveTile(id).calc) openCalculator(id);
  else openBrief(id);
}
function refreshSnapshot() {
  if (LIVE_ON) {
    refreshTown();
    return;
  }
  showToast('실데이터를 불러오지 못했습니다. 잠시 뒤 다시 열어 보세요.');
}
export { openBrief, openTopic, refreshSnapshot };
