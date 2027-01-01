import { $, esc, maxPins, tiles, tileById } from './format.js';
import { pic } from './icons.js';
import { local, normalizedPins, state } from './state.js';
import { showToast } from './appearance.js';
import { rerenderAll } from './navigation.js';
import { openDialog } from './dialog.js';

function commitPins(next, message = '') {
  state.pins = normalizedPins(next);
  const persisted = local.set('pins', state.pins);
  rerenderAll(false);
  if (message)
    showToast(persisted ? message : '현재 화면에 관심 지표를 적용했어요. 저장 공간을 사용할 수 없습니다.');
}
function togglePin(id, fromHome) {
  const tile = tileById.get(id);
  if (!tile) return;
  if (state.pins.includes(id)) {
    commitPins(
      state.pins.filter((pin) => pin !== id),
      `${tile.name} 고정을 해제했어요.`,
    );
  } else {
    commitPins([...state.pins, id], `${tile.name} · 관심 지표에 추가했어요.`);
  }
  if (!fromHome && !$('dialog').open) {
    const pin = $('radarGrid').querySelector(`[data-do="pin"][data-id="${id}"]`);
    (pin || $('pinFilter'))?.focus({
      preventScroll: true,
    });
  }
}
function openPinEditor() {
  state.dialogParent = null;
  state.draftPins = state.pins.slice();
  const body = `<p class="dialog-sub">고정 지표에 모아 볼 항목을 골라 보세요. 숫자는 표시 순서예요.</p>
    <div class="pin-options">${tiles
      .map(
        (tile) => `
      <button class="pin-option" data-do="draftPin" data-id="${tile.id}" aria-pressed="false">
        ${pic(tile.id, 'mini')}
        <span class="pin-option-name">${esc(tile.name)}</span>
        <span class="pin-position"></span>
      </button>`,
      )
      .join('')}
    </div>`;
  const fixed = `<div class="dialog-footer">
    <button class="btn" id="clearPins" data-do="clearPins">모두 해제</button>
    <button class="btn primary" data-do="savePins" id="savePins">저장하기</button>
  </div>`;
  openDialog(state.pins.length ? '관심 지표 편집' : '관심 지표 선택', body, 'editPins', fixed);
  updateDraftPins();
}
function chooseDraftPin(id) {
  const draft = state.draftPins;
  const index = draft.indexOf(id);
  if (index >= 0) draft.splice(index, 1);
  else draft.push(id);
  updateDraftPins();
}
function updateDraftPins() {
  $('dialogBody')
    .querySelectorAll('.pin-option')
    .forEach((button) => {
      const position = state.draftPins.indexOf(button.dataset.id);
      button.classList.toggle('chosen', position >= 0);
      button.setAttribute('aria-pressed', String(position >= 0));
      button.querySelector('.pin-position').textContent = position >= 0 ? position + 1 : '';
    });
  $('savePins').textContent = `저장하기 (${state.draftPins.length}/${maxPins})`;
}
export { commitPins, togglePin, openPinEditor, chooseDraftPin, updateDraftPins };
