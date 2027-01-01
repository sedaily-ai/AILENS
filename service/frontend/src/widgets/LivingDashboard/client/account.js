import { signal } from './scope.js';
import { esc, clone } from './format.js';
import { state, account } from './state.js';
import { renderNoticeBadge } from './notices.js';
import { showToast } from './appearance.js';
import { rerenderAll } from './navigation.js';
import { openDialog, closeDialog } from './dialog.js';
import { saveConditions } from './forms.js';
import { openNotices } from './inbox.js';
import {
  accountBody,
  accountFromConditions,
  accountDescribe,
  renderAccountButton,
  compareAccount,
  clearAccount,
} from './accountState.js';
import { accountRequest } from '../../../features/living-economy/account/accountRequest.ts';

async function accountRefresh() {
  if (!account.me || account.busy) return;
  account.busy = true;
  account.sync = 'loading';
  if (state.dialogMode === 'account') openAccount();
  const response = await accountRequest('/api/me/conditions', {
    cache: 'no-store',
  }).catch(() => null);
  const rows = response?.ok ? await response.json().catch(() => null) : null;
  account.busy = false;
  if (response?.status === 401) {
    clearAccount('로그인이 만료됐어요. 다시 로그인해 주세요.');
    return;
  }
  if (!Array.isArray(rows) || !rows.every((x) => x && typeof x.key === 'string' && 'value' in x)) {
    account.sync = 'error';
    account.server = null;
    renderAccountButton();
  } else {
    account.server = accountFromConditions(rows);
    account.sync = null;
    compareAccount();
    if (!state.hasConditions && account.server && !account.sync) rerenderAll(false);
  }
  if (state.dialogMode === 'account') openAccount();
}
async function initAccount() {
  try {
    const status = await accountRequest('/api/auth/status', {
      cache: 'no-store',
    });
    if (!status.ok) return;
    const auth = await status.json();
    if (auth.preview) {
      account.custom = true;
      account.available = true;
      renderAccountButton();
      return;
    }
    if (!auth.available) return;
    account.custom = auth.custom === true;
    const me = await accountRequest('/api/me', {
      cache: 'no-store',
    });
    if (!me.ok && me.status !== 401) return;
    if (me.ok) {
      const user = await me.json();
      if (!user?.userId) return;
      account.me = user;
    }
    account.available = true;
    renderAccountButton();
    renderNoticeBadge();
    if (state.dialogMode === 'notices') openNotices(state.noticeFilter);
    if (account.me) await accountRefresh();
  } catch {}
}
function openAccount() {
  if (signal.aborted) return;
  if (!account.me) {
    location.replace('/mylens/login');
    return;
  }
  const me = account.me;
  let section;
  if (account.sync === 'loading') section = "<p role='status'>계정 조건을 확인하고 있어요.</p>";
  else if (account.sync === 'error')
    section =
      '<p role="alert">계정 조건을 확인하지 못했어요.</p><button class="btn" data-do="accountRetry">다시 확인</button>';
  else if (account.sync === 'save')
    section = `<h3>이 기기 조건을 계정에 저장할까요?</h3><p>${esc(accountDescribe(state.profile))}</p>`;
  else if (account.sync === 'differ')
    section = `<h3>계정 조건과 이 기기 조건이 달라요</h3><p>계정: ${esc(accountDescribe(account.server))}<br>이 기기: ${esc(accountDescribe(state.profile))}</p>`;
  else
    section = `<h3>계정 조건</h3><p>${esc(accountDescribe(account.server))} · 저장된 항목은 이 기기와 같아요.</p>`;
  const buttons =
    account.sync === 'save'
      ? `<button class="btn primary" data-do="accountSave">계정에 저장</button>`
      : account.sync === 'differ'
        ? `<button class="btn primary" data-do="accountApply">계정 조건으로 바꾸기</button><button class="btn" data-do="accountSave">이 기기 조건을 계정에 저장</button>`
        : '';
  openDialog(
    '내 계정',
    `<p class="dialog-sub"><strong>${esc(me.displayName || '이름 없음')}</strong>${me.email ? '<br>' + esc(me.email) : ''}</p>${section}
    <p class="dialog-sub">금액(대출 잔액·금리·환전 금액·목표가)은 계정에 저장하지 않고 이 기기에만 있어요.</p>`,
    'account',
    `<div class="account-actions">${buttons}<a class="btn" href="/mylens/memory">저장 내용·연결 해제</a><button class="btn" data-do="accountLogout">로그아웃</button></div>`,
  );
}
async function accountSave() {
  if (account.busy || !account.me || !['save', 'differ'].includes(account.sync)) return;
  account.busy = true;
  const response = await accountRequest('/api/me/migrate', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(accountBody(state.profile)),
  }).catch(() => null);
  account.busy = false;
  if (response?.status === 401) {
    clearAccount('로그인이 만료됐어요. 다시 로그인해 주세요.');
    return;
  }
  if (!response?.ok) {
    showToast('계정에 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return;
  }
  await accountRefresh();
  if (!account.me) return;
  if (account.sync !== null) {
    showToast('저장 결과를 확인해 주세요.');
    return;
  }
  if (state.dialogMode === 'account') closeDialog();
  showToast('이 기기 조건을 계정에 저장했어요.');
}
function accountApply() {
  if (account.busy || !account.server || account.sync !== 'differ') return;
  const next = clone(state.profile);
  ['district', 'loanType', 'stockCode', 'housingDistrict'].forEach((key) => {
    if (account.server[key] != null) next[key] = account.server[key];
  });
  if (saveConditions(next)) showToast('계정에 저장된 조건으로 바꿨어요.');
}
async function accountLogout() {
  if (account.busy || !account.me) return;
  account.busy = true;
  const response = await accountRequest('/api/auth/logout', {
    method: 'POST',
  }).catch(() => null);
  account.busy = false;
  if (response?.status === 401) {
    clearAccount('로그인이 만료됐어요.');
    return;
  }
  if (response?.status !== 204) {
    showToast('로그아웃하지 못했어요. 다시 시도해 주세요.');
    return;
  }
  clearAccount('로그아웃했어요. 조건은 이 기기에 그대로 있어요.');
  if (!signal.aborted) location.replace('/mylens');
}
export { accountRefresh, initAccount, openAccount, accountSave, accountApply, accountLogout };
