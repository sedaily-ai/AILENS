import { DATA } from './catalog.js';
import { $, esc, has } from './format.js';
import { state, account } from './state.js';
import { renderNoticeBadge } from './notices.js';
import { showToast } from './appearance.js';
import { closeDialog } from './dialog.js';

function accountBody(p) {
  const interests = ['company:' + p.stockCode];
  if (p.housingDistrict) interests.push('housing:' + p.housingDistrict);
  return {
    region: p.district,
    loanType: p.loanType,
    interests,
  };
}
function accountFromConditions(list) {
  const get = (key) => (Array.isArray(list) ? list : []).find((item) => item && item.key === key)?.value;
  const region = get('region'),
    loan = get('loanType'),
    interests = Array.isArray(get('interests')) ? get('interests').map(String) : [];
  const pick = (prefix) => interests.find((value) => value.startsWith(prefix))?.slice(prefix.length) ?? null;
  const out = {
    district: typeof region === 'string' && has(DATA.districts, region) ? region : null,
    loanType: ['variable', 'fixed', 'none'].includes(loan) ? loan : null,
    stockCode: ((code) => (code && has(DATA.stocks, code) ? code : null))(pick('company:')),
    housingDistrict: ((name) => (name && has(DATA.housing, name) ? name : null))(pick('housing:')),
  };
  return Object.values(out).some(Boolean) ? out : null;
}
function accountSame(server, p) {
  return ['district', 'loanType', 'stockCode', 'housingDistrict'].every(
    (key) => server[key] == null || server[key] === p[key],
  );
}
function accountDescribe(c) {
  const loan =
    {
      variable: '변동금리',
      fixed: '고정금리',
      none: '대출 없음',
    }[c.loanType] || '';
  const stock = c.stockCode && DATA.stocks[c.stockCode] ? DATA.stocks[c.stockCode].company : '';
  return (
    [c.district, c.housingDistrict ? '집 ' + c.housingDistrict : '', stock, loan]
      .filter(Boolean)
      .join(' · ') || '저장된 조건 없음'
  );
}
function renderAccountButton() {
  const button = $('accountButton');
  if (!account.available) {
    button.hidden = true;
    return;
  }
  button.hidden = false;
  if (account.me) {
    const name = (account.me.displayName || account.me.email || '?').trim();
    const hint =
      {
        save: '조건 저장',
        differ: '조건 비교',
        error: '다시 확인',
        loading: '확인 중',
      }[account.sync] || '';
    button.innerHTML = `<span aria-hidden="true" style="display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--primary);color:#fff;font-size:12px;font-weight:700">${esc(name.slice(0, 1).toUpperCase())}</span>${hint}`;
    button.setAttribute('aria-label', hint ? '내 계정 · ' + hint : '내 계정');
  } else {
    button.textContent = '로그인';
    button.setAttribute('aria-label', '로그인');
  }
}
function compareAccount() {
  if (!account.me || account.sync === 'loading' || account.sync === 'error') return;
  account.sync = !account.server ? 'save' : accountSame(account.server, state.profile) ? null : 'differ';
  renderAccountButton();
}
function clearAccount(message) {
  account.me = null;
  account.server = null;
  account.sync = null;
  account.busy = false;
  renderNoticeBadge();
  if (state.dialogMode === 'account') closeDialog();
  renderAccountButton();
  showToast(message);
}
export {
  accountBody,
  accountFromConditions,
  accountDescribe,
  renderAccountButton,
  compareAccount,
  clearAccount,
};
