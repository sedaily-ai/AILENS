import { DATA } from './catalog.js';
import { tileState, badge } from './availability.js';
import { $, esc, clone, tileById, calcIds, calcNames, won, money } from './format.js';
import { icon } from './icons.js';
import { state } from './state.js';
import { resolveTile } from './context.js';
import { calculation } from './calculators.js';
import { externalLink } from './dashboard.js';
import { openDialog } from './dialog.js';
import { metricsHTML, extraNoticeHTML, detailNewsHTML } from './reportFields.js';
import { syncAmounts, numericField, readNumericForm, saveConditions } from './forms.js';

function calculatorFields(id, context) {
  if (id === 'interest') {
    return `
      <div class="field-grid">
        ${numericField('principal', context, {
          full: true,
          id: 'calcPrincipal',
        })}
        ${numericField('currentRate', context, {
          id: 'calcCurrent',
        })}
        ${numericField('compareRate', context, {
          id: 'calcCompare',
          label: '비교 금리 (연 %)',
        })}
      </div>
      ${context.loanType === 'none' ? '<p class="field-help">대출 없음으로 설정되어 있어요. 계산은 가능하며 오늘의 금리 변화 항목에는 반영하지 않습니다.</p>' : ''}`;
  }
  if (id === 'housing') {
    const housing = DATA.housing[context.housingDistrict];
    const diff = Math.max(0, (housing.deposit || 0) - (housing.previousDeposit || housing.deposit || 0));
    return `
      <div class="field-grid">
        ${numericField('rentPrincipal', context, {
          id: 'calcRentPrincipal',
        })}
        ${numericField('rentRate', context, {
          id: 'calcRentRate',
        })}
      </div>
      <p class="calc-baseline">${badge(false, 'housing')} ${tileState('housing') === 'live' && housing.deposit != null ? `${esc(context.housingDistrict)} 전세 신규 계약 월 중위 ${housing.previousDeposit == null ? '' : money(housing.previousDeposit) + ' → '}${money(housing.deposit)}.` : '실데이터를 불러오지 못해 기준 보증금을 표시하지 않습니다.'} 실제로 빌릴 금액만 입력하세요.</p>
      ${
        tileState('housing') === 'live' && housing.deposit != null && housing.previousDeposit != null
          ? `<div class="calc-presets">
        <button type="button" class="btn small" data-do="presetRent" data-value="${diff / 10000}">전월 대비 상승분 ${money(diff)} 적용</button>
      </div>`
          : ''
      }`;
  }
  const v = tileById.get('market').values;
  return `
    <p><a class="btn small" href="/mylens?topic=fx&card=fx-jpy">일본 엔화 환전 계산·관련 레터 보기</a></p>
    <div class="field-grid">
      ${numericField('dollars', context, {
        id: 'calcDollars',
      })}
      ${numericField('exchangeRate', context, {
        id: 'calcExchangeRate',
      })}
      ${numericField('referenceExchangeRate', context, {
        id: 'calcReferenceRate',
      })}
      ${numericField('exchangeFeeRate', context, {
        id: 'calcExchangeFee',
      })}
    </div>
    <p class="calc-baseline">${badge(false, 'market')} ${tileState('market') === 'live' && v.exchangeRate != null ? `초기 적용 환율은 ${won(v.exchangeRate)}, 비교 환율은 ${won(v.previousExchangeRate)}입니다.` : '환율을 받지 못했어요.'} 실제 은행의 달러 매수 환율을 직접 입력하세요.</p>
    <div class="calc-presets">
      ${tileState('market') === 'live' && v.exchangeRate != null ? `<button type="button" class="btn small" data-do="presetExchange">기준 환율 다시 적용</button>` : ''}
      <button type="button" class="btn small" data-do="swapExchange">${icon('swap')}두 환율 바꾸기</button>
    </div>`;
}
function calculatorReference(id) {
  const model = resolveTile(id);
  const event = model.event;
  return `<section class="report-section">
    <h3>${badge(false, id)} ${id === 'interest' ? '금리 참고 지표' : id === 'market' ? '환율·코스피 참고 지표' : '전세·청약 참고 보고서'}</h3>
    <p>${esc(model.detail)}</p>
    ${metricsHTML(model.metrics)}
    <p>${esc(model.tip)}</p>
    <div class="brief-extra">
      ${model.providers.map((provider) => externalLink(provider, '', 'text-button')).join('')}
      ${event ? `<button type="button" class="text-button" data-do="chooseEvent" data-event="${event.id}">${icon('calendar')}관련 일정 추가</button>` : ''}
    </div>
    <p class="source-note">${esc(model.sourceNote)}</p>
  </section>`;
}
function openCalculator(id = 'interest', keepDraft = false) {
  if (!calcIds.includes(id)) id = 'interest';
  if (!keepDraft || !state.calcDraft) {
    state.calcDraft = clone(state.profile);
    state.calcInputs = {};
    state.dialogParent = null;
  }
  state.calcTopic = id;
  const context = state.calcDraft;
  const model = resolveTile(id);
  const body = `
    <div class="calc-tabs" aria-label="계산 항목">
      ${calcIds.map((key) => `<button class="calc-tab${key === id ? ' active' : ''}" data-do="calcTab" data-id="${key}" aria-pressed="${key === id}">${esc(calcNames[key])}</button>`).join('')}
    </div>
    <p class="dialog-sub">${id === 'interest' ? '현재 금리와 제안받은 금리를 입력하면 월 이자 차이를 바로 볼 수 있어요.' : id === 'housing' ? '추가로 빌릴 금액과 금리를 입력하면 월 이자를 계산해요.' : '달러 금액과 두 환율을 입력해 원화 비용을 비교해 보세요.'}</p>
    <form id="calculatorForm" autocomplete="off">
      ${calculatorFields(id, context)}
      <div id="calcResult" aria-live="polite" aria-atomic="true"></div>
    </form>
    <details class="reading-details" id="formulaDetails" hidden>
      <summary>계산 방법과 유의사항</summary>
      <p id="calcFormula"></p>
      <p class="field-help" id="calcCaution"></p>
    </details>
    <details class="reading-details">
      <summary>${id === 'interest' ? '공시 금리' : id === 'market' ? '환율·코스피' : '전세·청약'} 참고 자료</summary>
      ${calculatorReference(id)}
    </details>
    ${id === 'housing' ? extraNoticeHTML(id) : ''}
    ${detailNewsHTML(model)}
    <p class="field-help">초기 원금과 달러 금액은 예시예요. 입력한 금액과 금리는 저장을 누르면 이 기기에만 남아요.</p>`;
  const fixed = `<div class="dialog-footer">
    <button class="btn" data-do="close">닫기</button>
    <button class="btn primary" data-do="saveCalc" id="saveCalc">${icon('check')}내 조건 저장</button>
  </div>`;
  openDialog('내 조건으로 바로 계산', body, 'calculate', fixed, true);
  for (const input of $('calculatorForm').querySelectorAll('input[type="number"]')) {
    const raw = state.calcInputs[id]?.[input.name];
    if (raw !== undefined) input.value = raw;
  }
  updateCalculator();
}
// 빈칸이 있는 입력은 창을 닫기 전까지만 유지하고 저장용 조건과 분리한다.
function rememberCalculatorFields() {
  state.calcInputs[state.calcTopic] = Object.fromEntries(new FormData($('calculatorForm')));
}
function updateCalculator() {
  const form = $('calculatorForm');
  if (!form || !state.calcDraft) return false;
  syncAmounts(form);
  const next = readNumericForm(form, state.calcDraft);
  if (!next) {
    const invalid = Array.from(form.querySelectorAll('input:invalid'));
    const error = invalid.find((input) => !input.validity.valueMissing || input.validity.badInput);
    const message = error
      ? '표시된 입력값을 확인해 주세요.'
      : '빈칸을 채우면 여기에 계산 결과가 표시돼요.';
    $('calcResult').innerHTML = `<div class="calc-result ${error ? 'invalid' : 'pending'}"><p>${esc(message)}</p></div>`;
    $('formulaDetails').hidden = true;
    $('saveCalc').disabled = true;
    return false;
  }
  state.calcDraft = next;
  const c = calculation(state.calcTopic, next);
  $('formulaDetails').hidden = false;
  $('saveCalc').disabled = false;
  $('calcResult').innerHTML = `
    <div class="calc-result">
      <div class="calc-result-label">${icon('calc')}${esc(c.label)}</div>
      <strong class="${c.color}">${esc(c.result)}</strong>
      <p>${esc(c.description)}</p>
    </div>
    ${c.rows.map(([label, value]) => `<div class="calc-line"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('')}`;
  $('calcFormula').textContent = c.formula;
  $('calcCaution').textContent = c.caution;
  return true;
}
function saveCalc() {
  if (!updateCalculator()) {
    $('calculatorForm')?.reportValidity();
    return;
  }
  const next = clone(state.calcDraft);
  saveConditions(next, state.calcTopic);
}
function switchCalcTab(id) {
  if (!calcIds.includes(id) || id === state.calcTopic) return;
  rememberCalculatorFields();
  openCalculator(id, true);
}
export { openCalculator, rememberCalculatorFields, updateCalculator, saveCalc, switchCalcTab };
