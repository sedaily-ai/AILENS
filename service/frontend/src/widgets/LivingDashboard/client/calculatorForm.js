import { DATA } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { tileState, badge } from './availability.js';
import { $, esc, clone, tileById, calcIds, calcNames, rate, won, money } from './format.js';
import { icon } from './icons.js';
import { state } from './state.js';
import { resolveTile } from './context.js';
import { calculation } from './calculators.js';
import { externalLink } from './dashboard.js';
import { openDialog } from './dialog.js';
import { metricsHTML, extraNoticeHTML, detailNewsHTML } from './reportFields.js';
import { numericField, readNumericForm, saveConditions } from './forms.js';

function calculatorFields(id, context) {
  if (id === 'interest') {
    const v = tileById.get('interest').values;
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
      <p class="calc-baseline">현재 적용금리와 같은 조건으로 제안받은 금리를 입력하세요. 공시 지표는 참고용입니다.</p>
      ${LIVE_ON && LIVE.interest ? `<p class="field-help">한국은행 ECOS ${esc(LIVE.interest.ecosMonth)} 주담대 신규 평균 ${rate(LIVE.interest.ecosLatest)}%<br>금융감독원 ${esc(LIVE.interest.bankMonth || '')} 은행권 아파트 분할상환 최저 ${v.mortgageLower == null ? '자료 미확인' : rate(v.mortgageLower) + '%'}</p>` : ''}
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
    state.dialogParent = null;
  }
  state.calcTopic = id;
  const context = state.calcDraft;
  const model = resolveTile(id);
  const body = `
    <div class="calc-tabs" aria-label="계산 항목">
      ${calcIds.map((key) => `<button class="calc-tab${key === id ? ' active' : ''}" data-do="calcTab" data-id="${key}" aria-pressed="${key === id}">${esc(calcNames[key])}</button>`).join('')}
    </div>
    <div class="dialog-notice">
      ${badge(true)}
      <span>원금과 달러 금액의 초기값은 예시입니다. 주담대 비교에는 직접 입력하거나 저장한 금리만 사용합니다. 빈칸은 직접 입력하세요.</span>
    </div>
    <form id="calculatorForm" autocomplete="off">
      ${calculatorFields(id, context)}
      <div id="calcResult" aria-live="polite" aria-atomic="true"></div>
    </form>
    <div class="brief-tip">
      <strong>${icon('info')}계산 방법</strong>
      <p id="calcFormula"></p>
      <p class="field-help" id="calcCaution"></p>
    </div>
    ${calculatorReference(id)}
    ${id === 'housing' ? extraNoticeHTML(id) : ''}
    ${detailNewsHTML(model)}
    <p class="field-help">입력한 조건은 저장 전까지 계산기에서만 사용됩니다. 세 계산 항목을 전환하면서 값을 비교할 수 있습니다.</p>`;
  const fixed = `<div class="dialog-footer">
    <button class="btn" data-do="close">닫기</button>
    <button class="btn primary" data-do="saveCalc" id="saveCalc">${icon('check')}내 조건 저장</button>
  </div>`;
  openDialog('내 조건으로 바로 계산', body, 'calculate', fixed, true);
  updateCalculator();
}
function updateCalculator() {
  const form = $('calculatorForm');
  if (!form || !state.calcDraft) return false;
  const next = readNumericForm(form, state.calcDraft);
  if (!next) {
    $('calcResult').innerHTML =
      `<div class="calc-result invalid"><p>모든 입력칸에 허용 범위 안의 숫자를 입력해 주세요. 금리와 환율은 소수점 둘째 자리까지 입력할 수 있습니다.</p></div>`;
    $('saveCalc').disabled = true;
    return false;
  }
  state.calcDraft = next;
  const c = calculation(state.calcTopic, next);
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
  if (!updateCalculator() && !calculation(state.calcTopic, state.calcDraft).pending) {
    $('calculatorForm').reportValidity();
    return;
  }
  openCalculator(id, true);
}
export { openCalculator, updateCalculator, saveCalc, switchCalcTab };
