import { DATA } from './catalog.js';
import { esc, clone, tileById, round } from './format.js';
import { local, FIELD_DEFS, validNumber, normalizedProfile, state } from './state.js';
import { groupTiles } from './context.js';
import { showToast } from './appearance.js';
import { updateNavigation } from './dashboard.js';
import { rerenderAll } from './navigation.js';
import { closeDialog } from './dialog.js';
import { compareAccount } from './accountState.js';

function optionsHTML(options, selectedValue) {
  return options
    .map((option) => {
      const key = Array.isArray(option) ? option[0] : option;
      const label = Array.isArray(option) ? option[1] : option;
      return `<option value="${esc(key)}"${String(key) === String(selectedValue) ? ' selected' : ''}>${esc(label)}</option>`;
    })
    .join('');
}
function numericField(key, context, options = {}) {
  const def = FIELD_DEFS[key];
  let value = key === 'stockTarget' ? context.stockTargets[context.stockCode] : context[key];
  const missing = value == null;
  value = value / (def.scale || 1);
  let display = String(value);
  if (['currentRate', 'targetRate', 'compareRate', 'rentRate', 'exchangeFeeRate'].includes(key))
    display = Number(value).toFixed(2);
  if (missing) display = '';
  const id = options.id || 'field_' + key;
  return `<label class="field${options.full ? ' full' : ''}">
    <span>${esc(options.label || def.label)}</span>
    <input type="number" name="${key}" id="${id}" inputmode="${def.step === 1 ? 'numeric' : 'decimal'}" min="${def.min}" max="${def.max}" step="${def.step}" value="${esc(display)}" ${missing && !options.id ? '' : 'required'} autocomplete="off" aria-label="${esc(options.label || def.label)}">
  </label>`;
}
function selectField(name, label, options, value, full = false) {
  return `<label class="field${full ? ' full' : ''}">
    <span>${esc(label)}</span>
    <select name="${name}" id="field_${name}">${optionsHTML(options, value)}</select>
  </label>`;
}
function readNumericForm(form, base) {
  if (!form || !form.checkValidity()) return null;
  const next = clone(base);
  const entries = Array.from(form.querySelectorAll('input[type="number"]'));
  for (const input of entries) {
    if (input.disabled) continue;
    const key = input.name;
    const def = FIELD_DEFS[key];
    if (!input.required && input.value === '') {
      next[key] = null;
      continue;
    }
    if (!def) continue;
    const value = round(input.valueAsNumber * (def.scale || 1), 2);
    if (!validNumber(key, value)) return null;
    if (key === 'stockTarget') next.stockTargets[next.stockCode] = value;
    else next[key] = value;
  }
  return next;
}
function saveConditions(next, topic = null) {
  state.profile = normalizedProfile(next);
  state.hasConditions = true;
  state.manualTopic = !!topic;
  const persisted = local.set('profile43', state.profile);
  compareAccount();
  closeDialog();
  if (topic && tileById.has(topic)) {
    if (state.activeMenu === 'calendar' || !groupTiles().some((tile) => tile.id === topic)) {
      state.activeMenu = 'home';
      state.radarFilter = 'all';
      updateNavigation();
    }
    state.selected = topic;
  }
  rerenderAll(true);
  showToast(
    persisted
      ? DATA.meta.saveMessage
      : '내 조건을 현재 화면에 적용했어요. 저장 공간을 사용할 수 없어 새로 열면 초기화됩니다.',
  );
  return persisted;
}
export { numericField, selectField, readNumericForm, saveConditions };
