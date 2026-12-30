import { DATA } from './catalog.js';
import { esc, dateKey, formatDate } from './format.js';
import { icon, pic } from './icons.js';
import { state, account } from './state.js';
import { usesMyConditions } from './ranking.js';
import { noticeList, renderNoticeBadge } from './notices.js';
import { detailLinks } from './appearance.js';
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
    '알림센터',
    body,
    'notices',
    `<div class="dialog-footer"><button class="btn" data-do="profile">내 조건 수정</button><button class="btn primary" data-do="mailSettings">${icon('settings')}이메일 알림</button></div>`,
  );
  renderNoticeBadge(rows);
}
async function mailSettings(enable) {
  const request = ++state.mailRequest;
  const user = account.me;
  const back = '<button class="btn" data-do="notices">알림센터</button>';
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
    view('현재 이메일 발송을 이용할 수 없습니다. 지금은 알림센터에서 마감을 확인해 주세요.');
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
function openMenu() {
  state.dialogParent = null;
  const menuIcons = {
    home: 'home',
    wallet: 'wallet',
    stocks: 'chart',
    town: 'location',
    house: 'house',
    calendar: 'calendar',
  };
  const body = `<p class="dialog-sub"><strong>까치 · 생활경제 AI</strong><br>MY LENS · 실데이터 연동</p>
    <div class="menu-grid">${Object.values(detailLinks).join('')}
      ${DATA.menus
        .map(
          (menu) => `
        <button class="btn ${state.activeMenu === menu.id ? 'active' : ''}" data-do="nav" data-id="${menu.id}"${state.activeMenu === menu.id ? ' aria-current="page"' : ''}>
          ${icon(menuIcons[menu.id])}${esc(menu.label)}
        </button>`,
        )
        .join('')}
    </div>
    <div class="list-stack">
      <button class="list-button" data-do="profile">${icon('settings')}<span><strong>내 조건 수정</strong><small>대출·종목·지역·마감 기준</small></span>${icon('right')}</button>
      ${account.available ? `<button class="list-button" data-do="account">${icon('check')}<span><strong>${account.me ? '내 계정' : '로그인'}</strong><small>${account.me ? '조건 동기화·로그아웃' : '다른 기기에서도 조건 이어 쓰기'}</small></span>${icon('right')}</button>` : ''}
      <button class="list-button" data-do="notices">${icon('bell')}<span><strong>알림센터</strong><small>안 읽은 알림 ${noticeList().filter((r) => r.unread).length}건</small></span>${icon('right')}</button>
      <button class="list-button" data-do="chooseEvent">${icon('calendar')}<span><strong>일정·마감 추가</strong><small>주요 일정 선택 후 .ics 다운로드</small></span>${icon('right')}</button>
      <button class="list-button" data-do="theme">${icon(state.theme === 'dark' ? 'sun' : 'moon')}<span><strong>${state.theme === 'dark' ? '라이트' : '다크'} 테마로 전환</strong></span>${icon('right')}</button>
      <button class="list-button" data-do="info">${icon('info')}<span><strong>서비스·데이터 안내</strong></span>${icon('right')}</button>
    </div>`;
  openDialog('전체 메뉴', body, 'menu');
}
export { openNotices, mailSettings, openMenu };
