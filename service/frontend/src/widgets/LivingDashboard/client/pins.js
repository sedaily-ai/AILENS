import { $, esc, maxPins, tiles, tileById } from './format.js';
import { icon, pic } from './icons.js';
import { local, normalizedPins, state } from './state.js';
import { resolveTile } from './context.js';
import { showToast } from './appearance.js';
import { rerenderAll } from './navigation.js';
import { openDialog } from './dialog.js';
import { dialogFooter } from './reportFields.js';

function commitPins(next, message = '') {
  state.pins = normalizedPins(next);
  const persisted = local.set('pins', state.pins);
  rerenderAll(false);
  if (message)
    showToast(persisted ? message : '현재 화면에 고정 요약을 적용했어요. 저장 공간을 사용할 수 없습니다.');
}
function togglePin(id) {
  const tile = tileById.get(id);
  if (!tile) return;
  if (state.pins.includes(id)) {
    commitPins(
      state.pins.filter((pin) => pin !== id),
      `${tile.name} 고정을 해제했어요.`,
    );
  } else if (state.pins.length >= maxPins) {
    openReplacement(id);
  } else {
    commitPins([...state.pins, id], `${tile.name} · 고정 요약에 추가했어요.`);
  }
  if (!$('dialog').open) {
    const pin = $('radarGrid').querySelector(`[data-do="pin"][data-id="${id}"]`);
    (pin || $('radarFilters').querySelector('[aria-pressed="true"]'))?.focus({
      preventScroll: true,
    });
  }
}
function openReplacement(id) {
  state.pendingPin = id;
  state.dialogParent = null;
  const body = `<p class="dialog-sub">고정 요약은 최대 <strong>${maxPins}개</strong>까지 가능해요.<br><strong>${esc(tileById.get(id).name)}</strong>과 교체할 관심사를 고르세요.</p>
    <div class="list-stack">${state.pins
      .map((pinId) => {
        const model = resolveTile(pinId);
        return `<button class="list-button" data-do="replacePin" data-id="${pinId}">
        ${pic(pinId)}
        <span><strong>${esc(model.name)}</strong><small>${esc(model.pinLabel)} ${esc(model.pinValue)}</small></span>
        ${icon('swap')}
      </button>`;
      })
      .join('')}</div>`;
  openDialog(
    '어떤 관심사와 바꿀까요?',
    body,
    'replace',
    dialogFooter('close', '취소', 'editPins', '전체 편집'),
  );
}
function openPinEditor() {
  state.dialogParent = null;
  state.draftPins = state.pins.slice();
  const body = `<p class="dialog-sub">자주 확인할 관심사를 <strong>최대 ${maxPins}개</strong> 고르세요. 선택한 순서대로 고정 요약에 표시됩니다.</p>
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
    </div>
    <p class="pin-hint" id="pinHint" role="status"></p>`;
  const fixed = `<div class="dialog-footer">
    <button class="btn" data-do="clearPins">모두 해제</button>
    <button class="btn primary" data-do="savePins" id="savePins">저장하기</button>
  </div>`;
  openDialog('고정 요약 편집', body, 'editPins', fixed);
  updateDraftPins();
}
function updateDraftPins(error = false) {
  $('dialogBody')
    .querySelectorAll('[data-do="draftPin"]')
    .forEach((button) => {
      const position = state.draftPins.indexOf(button.dataset.id);
      button.classList.toggle('chosen', position >= 0);
      button.setAttribute('aria-pressed', String(position >= 0));
      button.querySelector('.pin-position').textContent = position >= 0 ? position + 1 : '';
    });
  $('pinHint').classList.toggle('error', error);
  $('pinHint').textContent = error
    ? `이미 ${maxPins}개를 골랐어요. 기존 선택을 하나 해제해 주세요.`
    : `선택한 관심사 ${state.draftPins.length}/${maxPins}개`;
  $('savePins').textContent = `저장하기 (${state.draftPins.length}/${maxPins})`;
}
export { commitPins, togglePin, openReplacement, openPinEditor, updateDraftPins };
