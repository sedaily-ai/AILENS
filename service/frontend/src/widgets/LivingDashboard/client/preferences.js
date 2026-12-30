import { DATA, USER_PROFILE } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { tileState } from './availability.js';
import { $, esc, clone, rate, money } from './format.js';
import { icon } from './icons.js';
import { normalizedProfile, state } from './state.js';
import { pct } from './observationsView.js';
import { calculateState } from './ranking.js';
import { showToast } from './appearance.js';
import { openDialog } from './dialog.js';
import { syncAmounts, numericField, selectField, readNumericForm, saveConditions } from './forms.js';

function profileFormHTML(context) {
  const stocks = Object.entries(DATA.stocks).map(([code, stock]) => [code, stock.company]);
  return `<p class="dialog-sub">관심 있는 항목만 열어 보세요. 바꾼 내용은 저장하기 전에 미리 볼 수 있어요.</p>
    <form id="profileForm" autocomplete="off">
      <details class="profile-section" id="pref-loan">
        <summary>${icon('shield')}<span>대출·관심 금리</span><small></small>${icon('right')}</summary>
        <div class="field-grid">
          <div class="loan-options" role="radiogroup" aria-label="대출 유형">
            ${[['variable', '변동금리'], ['fixed', '고정금리'], ['none', '대출 없음']].map(([value, label]) =>
              `<label><input type="radio" name="loanType" value="${value}" ${context.loanType === value ? 'checked' : ''}><span>${label}</span></label>`
            ).join('')}
          </div>
          ${numericField('principal', context)}
          ${numericField('currentRate', context)}
          ${numericField('compareRate', context)}
          ${numericField('targetRate', context, {
            full: true,
          })}
        </div>
        <p class="field-help" id="loanHelp"></p>
      </details>
      <details class="profile-section" id="pref-stock">
        <summary>${icon('chart')}<span>관심 종목</span><small></small>${icon('right')}</summary>
        <div class="field-grid">
          ${selectField('stockCode', '관심 종목 선택', stocks, context.stockCode, true)}
        </div>
        <p class="field-help" id="stockHelp"></p>
      </details>
      <details class="profile-section" id="pref-district">
        <summary>${icon('location')}<span>내 동네·이동</span><small></small>${icon('right')}</summary>
        <div class="field-grid">
          ${selectField('district', '거주·관심 구', Object.keys(DATA.districts), context.district)}
          ${numericField('parkingTarget', context)}
        </div>
        <p class="field-help" id="districtHelp"></p>
      </details>
      <details class="profile-section" id="pref-housing">
        <summary>${icon('house')}<span>전세·청약</span><small></small>${icon('right')}</summary>
        <div class="field-grid">
          ${selectField('housingDistrict', '전세·청약 관심 지역', Object.keys(DATA.housing), context.housingDistrict, true)}
          ${numericField('rentPrincipal', context)}
          ${numericField('rentRate', context)}
        </div>
        <p class="field-help" id="housingHelp"></p>
      </details>
      <details class="profile-section" id="pref-exchange">
        <summary>${icon('exchange')}<span>환율·환전</span><small></small>${icon('right')}</summary>
        <div class="field-grid">
          ${numericField('dollars', context)}
          ${numericField('exchangeRate', context)}
          ${numericField('referenceExchangeRate', context)}
          ${numericField('exchangeFeeRate', context)}
        </div>
        <p class="field-help" id="exchangeHelp"></p>
      </details>
      <details class="profile-section" id="pref-deadlines">
        <summary>${icon('calendar')}<span>세금·청약 마감</span><small></small>${icon('right')}</summary>
        <label class="setting-toggle">
          <span>${LIVE_ON ? '세금 법정 납기' : '생활지원금 신청 마감'}</span>
          <input type="checkbox" id="field_benefitsEnabled" name="benefitsEnabled" role="switch" ${context.benefitsEnabled ? 'checked' : ''}>
        </label>
        <label class="setting-toggle">
          <span>관심 지역 청약 접수 마감</span>
          <input type="checkbox" id="field_housingEnabled" name="housingEnabled" role="switch" ${context.housingEnabled ? 'checked' : ''}>
        </label>
      </details>
      <div class="profile-preview">
        <h3>${icon('spark')}브리핑 미리보기</h3>
        <div id="profilePreview" aria-live="polite"></div>
      </div>
      <p class="field-help">처음 표시되는 원금과 달러 금액은 예시예요. 금액과 금리는 이 기기에만 저장돼요. 로그인 후 내 계정에서 지역·종목·대출 유형을 동기화할 수 있어요.</p>
      <button type="button" class="text-button" data-do="resetProfile">${icon('refresh')}처음 조건으로 되돌리기</button>
    </form>`;
}
function openProfile(returnId = '') {
  if (state.dialogMode === 'brief')
    state.dialogParent = {
      mode: 'brief',
      id: returnId || state.selected,
    };
  else state.dialogParent = null;
  state.profileDraft = clone(state.profile);
  const fixed = `<div class="dialog-footer">
    <button class="btn" data-do="close">취소</button>
    <button class="btn primary" data-do="saveProfile" id="saveProfile">${icon('check')}내 조건 저장</button>
  </div>`;
  openDialog('내 조건 설정', profileFormHTML(state.profileDraft), 'profile', fixed);
  updateProfilePreview();
  const group = {
    interest: 'loan', stock: 'stock', profitability: 'stock', disclosure: 'stock',
    commute: 'district', fuel: 'district', parking: 'district', housing: 'housing',
    market: 'exchange', benefits: 'deadlines',
  }[returnId];
  if (group) {
    const section = $('pref-' + group);
    section.open = true;
    $('dialogBody').scrollTop = section.offsetTop - $('dialogBody').offsetTop;
  }
}
function readProfileForm() {
  const form = $('profileForm');
  if (!form || !state.profileDraft) return null;
  const type = form.elements.loanType.value;
  syncAmounts(form);
  const off = type === 'none';
  ['principal', 'currentRate', 'targetRate', 'compareRate'].forEach((key) => {
    const input = $('field_' + key);
    input.disabled = off;
    (input.closest('.amount-input') || input.closest('.field')).hidden = off;
  });
  const base = clone(state.profileDraft);
  base.loanType = type;
  base.stockCode = $('field_stockCode').value;
  base.district = $('field_district').value;
  base.housingDistrict = $('field_housingDistrict').value;
  base.benefitsEnabled = $('field_benefitsEnabled').checked;
  base.housingEnabled = $('field_housingEnabled').checked;
  const next = readNumericForm(form, base);
  return next ? normalizedProfile(next) : null;
}
function updateProfilePreview() {
  if (state.dialogMode !== 'profile') return;
  const next = readProfileForm();
  if (!next) {
    $('profilePreview').innerHTML =
      '<div class="preview-row">표시된 입력값을 수정하면 브리핑을 미리 볼 수 있어요.</div>';
    const invalid = $('profileForm').querySelector('input:invalid');
    if (invalid) invalid.closest('details').open = true;
    $('saveProfile').disabled = true;
    return;
  }
  $('saveProfile').disabled = false;
  state.profileDraft = next;
  const summaries = {
    loan: { variable: '변동금리', fixed: '고정금리', none: '대출 없음' }[next.loanType],
    stock: DATA.stocks[next.stockCode]?.company,
    district: next.district,
    housing: next.housingDistrict,
    exchange: '$' + next.dollars.toLocaleString('en-US'),
    deadlines: [next.benefitsEnabled && '세금', next.housingEnabled && '청약'].filter(Boolean).join(' · ') || '꺼짐',
  };
  for (const [id, value] of Object.entries(summaries)) {
    $('pref-' + id).querySelector('summary small').textContent = value || '선택하기';
  }
  const result = calculateState(next);
  const loan = result.models.get('interest');
  const stock = result.models.get('stock');
  $('loanHelp').textContent =
    next.loanType === 'none'
      ? '대출 관련 변화를 오늘의 브리핑에서 제외합니다.'
      : next.loanType === 'fixed'
        ? `고정금리 · 금리 변화는 오늘의 브리핑에서 제외합니다. 비교 계산: ${loan.calcResult.summary}`
        : `${money(next.principal)} 기준 · ${loan.calcResult.summary} · 참고용 금융감독원 ${LIVE_ON ? LIVE.interest?.bankMonth || '' : ''} 은행 최저 ${loan.values.mortgageLower == null ? '확인 전' : rate(loan.values.mortgageLower) + '%'}`;
  $('stockHelp').textContent =
    tileState('stock') === 'live'
      ? `${stock.values.company} 영업이익 ${pct(stock.values.operatingProfitChange)}(전년 동기 대비) · 주가는 아직 연결 전입니다.`
      : '기업 실적 자료를 확인 중입니다.';
  $('districtHelp').textContent =
    `${next.district} · ${tileState('parking') === 'live' || tileState('commute') === 'live' ? '서울시 실시간 주차·혼잡도를 보여 줘요.' : '주차·혼잡도는 아직 받지 못했어요.'} ${tileState('fuel') === 'live' ? '기름값은 오피넷 구 평균입니다.' : '기름값은 아직 받지 못했어요.'}`;
  $('housingHelp').textContent = `추가 대출 월 이자 ${result.models.get('housing').calcResult.result}`;
  $('exchangeHelp').textContent = `달러 매수 예상 비용 ${result.models.get('market').calcResult.result}`;
  $('profilePreview').innerHTML = result.items
    .map(
      (item) => `
    <div class="preview-row">
      <span class="status-dot ${result.models.get(item.id).status}"></span>
      <span>${esc(item.text)} <span class="muted">${tileState(item.id) === 'live' ? '' : '· 자료 미확인'}</span></span>
    </div>`,
    )
    .join('');
}
function resetProfile() {
  state.profileDraft = clone(USER_PROFILE);
  $('dialogBody').innerHTML = profileFormHTML(state.profileDraft);
  $('dialogBody').scrollTop = 0;
  updateProfilePreview();
  showToast('처음 조건으로 바꿨어요. 저장하면 적용됩니다.');
}
function saveProfile() {
  const next = readProfileForm();
  if (!next) {
    $('profileForm')?.reportValidity();
    return;
  }
  saveConditions(next);
}
export { openProfile, updateProfilePreview, resetProfile, saveProfile };
