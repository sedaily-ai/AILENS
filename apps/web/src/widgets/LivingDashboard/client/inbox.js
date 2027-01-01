import { esc, dateKey, formatDate } from './format.js';
import { icon, pic } from './icons.js';
import { state, account } from './state.js';
import { usesMyConditions } from './ranking.js';
import { noticeList, renderNoticeBadge } from './notices.js';
import { openDialog, closeDialog } from './dialog.js';
import { clearAccount } from './accountState.js';
import { accountRequest } from '../../../features/living-economy/account/accountRequest.ts';

function openNotices(filter = 'all') {
  state.dialogParent = null;
  state.noticeFilter = filter;
  const rows = noticeList();
  const unread = rows.filter((row) => row.unread);
  const deadlines = rows.filter((row) => row.kind === 'deadline');
  const groups = [
    ['all', '전체', rows],
    ['unread', '안 읽음', unread],
    ['deadline', '마감', deadlines],
  ];
  const visible = groups.find((g) => g[0] === filter)[2];
  const empty =
    filter === 'unread'
      ? '안 읽은 알림이 없어요.'
      : filter === 'deadline'
        ? '7일 안에 확인된 마감이 없어요.'
        : '지금 확인할 변화나 마감이 없어요.';
  const body = `<div class="notice-tabs" role="group" aria-label="알림 분류">${groups.map(([key, label, list]) => `<button data-do="noticeFilter" data-id="${key}" aria-pressed="${key === filter}">${label} <b>${list.length}</b></button>`).join('')}</div>
    <div class="notice-meta"><span>${formatDate(dateKey, 'weekday')} 기준</span>
      <button data-do="readAll" ${unread.length ? '' : 'disabled'}>모두 읽음</button></div>
    <div class="list-stack">${
      visible
        .map(
          (item) => `
      <button class="list-button notice-row" data-do="noticeItem" data-key="${esc(item.key)}">
        ${pic(item.id)}
        <span><span class="notice-label">${item.unread ? '<i aria-label="안 읽음" role="img"></i>' : ''}${esc(item.tag)}</span>
          <strong>${esc(item.text)}</strong><small>${esc(item.reason)}</small></span>
        ${icon('right')}
      </button>`,
        )
        .join('') || `<div class="empty-box">${empty}</div>`
    }
    </div>
    <p class="source-note">${usesMyConditions() ? '내 조건' : '기본 설정'}에 맞는 변화와 7일 이내 마감을 보여줘요. 읽음 상태는 이 기기에 저장돼요.</p>`;
  openDialog(
    '생활경제 알림',
    body,
    'notices',
    `<div class="dialog-footer"><button class="btn" data-do="profile">내 조건 수정</button><button class="btn primary" data-do="mailSettings">${icon('settings')}이메일 알림</button></div>`,
  );
  renderNoticeBadge(rows);
}
async function mailSettings(enable) {
  const request = ++state.mailRequest;
  const user = account.me;
  const back = '<button class="btn" data-do="notices">생활경제 알림</button>';
  const view = (message, action = '', label = '') =>
    openDialog(
      '이메일 알림',
      `<p class="dialog-sub">공공서비스 신청과 계정에 저장한 관심 지역의 청약 접수 마감을 알려드려요.</p>
    <div class="empty-box" role="status">${esc(message)}</div>
    <p class="source-note">마감 전날 오전 9시(한국 시각)에 한 통으로 보내요. 확인된 일정이 없는 날은 발송하지 않아요. 신청 자격은 공고에서 확인해 주세요.</p>`,
      'mail',
      `<div class="dialog-footer">${back}${action ? `<button class="btn primary" data-do="${action}">${label}</button>` : ''}</div>`,
    );
  if (!user) {
    view(
      account.available ? '로그인 후 수신 설정을 확인할 수 있어요.' : '현재 로그인을 이용할 수 없습니다.',
      account.available ? 'account' : '',
      '로그인',
    );
    return;
  }
  const save = typeof enable === 'boolean';
  view(save ? '설정을 저장하고 있어요.' : '설정을 확인하고 있어요.');
  const options = save
    ? {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channel: enable ? 'email' : 'none',
          dailyLimit: enable ? 1 : 0,
          quietHours: {
            start: '22:00',
            end: '07:00',
          },
          topics: {
            deadlineDigestV1: enable,
          },
        }),
      }
    : {};
  const response = await accountRequest('/api/me/notify', {
    cache: 'no-store',
    ...options,
  }).catch(() => null);
  const data = response?.ok ? await response.json().catch(() => null) : null;
  if (request !== state.mailRequest || state.dialogMode !== 'mail' || account.me !== user) return;
  if (response?.status === 401) {
    closeDialog();
    clearAccount('다시 로그인해 주세요.');
    return;
  }
  if (!data) {
    view('설정을 확인할 수 없어요. 다시 시도해 주세요.', 'mailSettings', '다시 확인');
    return;
  }
  if (data.channel === 'email' && data.topics?.deadlineDigestV1 && data.deadlineConsentAt) {
    view(
      data.available ? '이메일 알림을 받고 있어요.' : '수신 설정은 켜져 있고 현재 발송은 중지됐어요.',
      'mailOff',
      '수신 해제',
    );
  } else if (!data.available)
    view('현재 이메일 발송을 이용할 수 없습니다. 지금은 생활경제 알림에서 마감을 확인해 주세요.');
  else if (!user.emailVerified) view('인증된 이메일이 필요해요.');
  else
    view(
      save
        ? '이메일 알림을 해제했어요.'
        : '신청하면 계정에 등록한 이메일로 보내요. 언제든 여기서 해제할 수 있어요.',
      'mailOn',
      '수신 동의하고 신청',
    );
}
export { openNotices, mailSettings };
