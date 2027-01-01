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
    showToast(persisted ? message : '현재 화면에 관심 지표를 적용했어요. 저장 공간을 사용할 수 없습니다.');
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
    commitPins([...state.pins, id], `${tile.name} · 관심 지표에 추가했어요.`);
  }
  if (!$('dialog').open) {
    const pin = $('radarGrid').querySelector(`[data-do="pin"][data-id="${id}"]`);
    (pin || $('pinFilter'))?.focus({
      preventScroll: true,
    });
  }
}
function openReplacement(id) {
  state.pendingPin = id;
  state.dialogParent = null;
  const body = `<p class="dialog-sub">관심 지표는 최대 <strong>${maxPins}개</strong>까지 가능해요.<br><strong>${esc(tileById.get(id).name)}</strong>과 교체할 관심사를 고르세요.</p>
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
  state.pendingPin = null;
  state.draftPins = state.pins.slice();
  const body = `<p class="dialog-sub">홈에 표시할 지표를 최대 ${maxPins}개 골라 보세요. 숫자는 표시 순서예요.</p>
    <div id="pinSwap" hidden></div>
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
    <button class="btn" id="clearPins" data-do="clearPins">모두 해제</button>
    <button class="btn primary" data-do="savePins" id="savePins">저장하기</button>
  </div>`;
  openDialog('관심 지표 편집', body, 'editPins', fixed);
  updateDraftPins();
}
function chooseDraftPin(id) {
  const draft = state.draftPins;
  const index = draft.indexOf(id);
  if (state.pendingPin && index >= 0) {
    draft[index] = state.pendingPin;
    state.pendingPin = null;
    updateDraftPins('교체했어요. 저장하면 홈에 반영돼요.');
    return;
  }
  if (index >= 0) draft.splice(index, 1);
  else if (draft.length < maxPins) draft.push(id);
  else state.pendingPin = id;
  updateDraftPins();
}
function updateDraftPins(message = '') {
  const pending = state.pendingPin;
  const wasSwapping = !$('pinSwap').hidden;
  const swap = $('pinSwap');
  swap.hidden = !pending;
  $('dialogBody').querySelector('.pin-options').hidden = !!pending;
  $('dialogBody').querySelector('.dialog-sub').hidden = !!pending;
  if (pending) {
    swap.innerHTML = `<p class="dialog-sub">새 지표는 <strong>${esc(tileById.get(pending).name)}</strong>입니다. 어떤 지표와 바꿀까요?</p>
      <div class="list-stack">${state.draftPins.map((key) => `
        <button class="list-button" data-do="draftPin" data-id="${key}">
          ${pic(key, 'mini')}<span><strong>${esc(tileById.get(key).name)}</strong></span>${icon('swap')}
        </button>`).join('')}</div>`;
  } else swap.replaceChildren();
  $('clearPins').textContent = pending ? '선택으로 돌아가기' : '모두 해제';
  $('savePins').hidden = !!pending;
  $('pinHint').textContent = message;
  if (pending) swap.querySelector('button').focus();
  $('dialogBody')
    .querySelectorAll('.pin-option')
    .forEach((button) => {
      const position = state.draftPins.indexOf(button.dataset.id);
      button.classList.toggle('chosen', position >= 0);
      button.setAttribute('aria-pressed', String(position >= 0));
      button.querySelector('.pin-position').textContent = position >= 0 ? position + 1 : '';
    });
  if (wasSwapping && !pending) $('dialogBody').querySelector('.pin-option.chosen')?.focus();
  $('savePins').textContent = `저장하기 (${state.draftPins.length}/${maxPins})`;
}
export { commitPins, togglePin, openReplacement, openPinEditor, chooseDraftPin, updateDraftPins };
