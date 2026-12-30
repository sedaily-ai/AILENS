import { DATA } from './catalog.js';
import { $, esc, clone, tileById, round, money } from './format.js';
import { local, FIELD_DEFS, validNumber, normalizedProfile, state } from './state.js';
import { groupTiles } from './context.js';
import { showToast } from './appearance.js';
import { navigate, rerenderAll } from './navigation.js';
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
const amounts = {
  principal: [5000, 10000, 20000, 30000],
  rentPrincipal: [1000, 3000, 5000, 10000],
  dollars: [100, 300, 500, 1000],
};
function amountLabel(key, value) {
  return key === 'dollars' ? '$' + value.toLocaleString('en-US') : money(value * 10000);
}
function syncAmounts(form) {
  for (const group of form.querySelectorAll('.amount-choices')) {
    const input = $(group.dataset.input);
    const value = input.valueAsNumber;
    const valid = input.validity.valid && Number.isFinite(value);
    $(input.id + 'Label').textContent = valid ? amountLabel(input.name, value) : '';
    for (const choice of group.children) {
      choice.setAttribute('aria-pressed', String(valid && Number(choice.dataset.value) === value));
    }
  }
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
  const presets = amounts[key];
  const label = options.label || def.label;
  const hint = def.step === 1 ? '숫자 입력' : '직접 입력';
  const field = `<label class="field${options.full ? ' full' : ''}">
    <span>${esc(label)}${presets ? `<b id="${id}Label" class="amount-label"></b>` : ''}</span>
    <input type="number" placeholder="${hint}" name="${key}" id="${id}" inputmode="${def.step === 1 ? 'numeric' : 'decimal'}" min="${def.min}" max="${def.max}" step="${def.step}" value="${esc(display)}" ${missing && !options.id ? '' : 'required'} autocomplete="off" aria-label="${esc(label)}" aria-describedby="${id}Error">
    <small class="field-error" id="${id}Error" role="status" hidden></small>
  </label>`;
  if (!presets) return field;
  return `<div class="amount-input">${field}
    <div class="amount-choices" data-input="${id}" role="group" aria-label="${esc(label)} 빠른 선택">
      ${presets.map((amount) => `<button type="button" data-do="amount" data-id="${id}" data-value="${amount}">${amountLabel(key, amount)}</button>`).join('')}
    </div></div>`;
}
function selectField(name, label, options, value, full = false) {
  return `<label class="field${full ? ' full' : ''}">
    <span>${esc(label)}</span>
    <select name="${name}" id="field_${name}">${optionsHTML(options, value)}</select>
  </label>`;
}
function readNumericForm(form, base) {
  if (!form) return null;
  const entries = Array.from(form.querySelectorAll('input[type="number"]'));
  for (const input of entries) {
    const error = $(input.id + 'Error');
    const { validity } = input;
    const missing = validity.valueMissing && !validity.badInput;
    const invalid = !input.disabled && !validity.valid && (!missing || form.id === 'profileForm');
    error.hidden = !invalid;
    input.setAttribute('aria-invalid', String(invalid));
    if (invalid) {
      const range = [input.min, input.max].map((n) => Number(n).toLocaleString('ko-KR')).join('~');
      error.textContent = missing ? '값을 입력해 주세요.' :
        `${range} 사이로 입력해 주세요. ${input.step === '1' ? '정수만 가능해요.' : '소수점 둘째 자리까지 가능해요.'}`;
    }
  }
  if (!form.checkValidity()) return null;
  const next = clone(base);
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
      navigate('home', { topic, scroll: false });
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
export { syncAmounts, numericField, selectField, readNumericForm, saveConditions };
