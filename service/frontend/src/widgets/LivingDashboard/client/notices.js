import { DATA } from './catalog.js';
import { tileState } from './availability.js';
import { $, dateKey, formatDate } from './format.js';
import { local, state, account } from './state.js';
import { calendarEvents } from './context.js';
import { showToast } from './appearance.js';

function noticeList() {
  const changes = [...state.currentModels.values()]
    .filter((m) => m.eligible && m.change && tileState(m.id) === 'live')
    .sort((a, b) => b.score - a.score || a.slot - b.slot)
    .map((m) => ({
      id: m.id,
      kind: 'change',
      ...m.change,
    }));
  const deadlines = calendarEvents()
    .filter(
      (e) =>
        e.real &&
        e.kind === 'deadline' &&
        e.days >= 0 &&
        e.days <= DATA.meta.deadlineWindow &&
        ((e.topic === 'benefits' && state.profile.benefitsEnabled) ||
          (e.topic === 'housing' && state.profile.housingEnabled)),
    )
    .map((e) => ({
      id: e.topic,
      kind: 'deadline',
      tag: '마감',
      eventId: e.id,
      days: e.days,
      text: e.title + ' ' + e.dday,
      reason: formatDate(e.date) + '까지 · ' + (e.district || '대상 여부 확인'),
    }));
  const rows = [
    ...deadlines.filter((e) => e.days <= 1),
    ...changes,
    ...deadlines.filter((e) => e.days > 1),
    ...state.todayItems.filter((e) => e.kind === 'schedule'),
  ];
  const read = local.get(noticeKey(), {});
  return rows.map((row) => {
    let hash = 0;
    for (const c of row.text) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
    const key = [row.id, row.eventId || '', hash].join('-');
    return {
      ...row,
      key,
      unread: read?.day !== dateKey || !Array.isArray(read.ids) || !read.ids.includes(key),
    };
  });
}
function noticeKey() {
  return 'noticeRead1-' + (account.me?.userId || 'guest');
}
function renderNoticeBadge(rows = noticeList()) {
  const n = rows.filter((row) => row.unread).length;
  const count = $('unreadCount');
  count.hidden = n === 0;
  count.textContent = n > 99 ? '99+' : String(n);
  const label = n ? `생활경제 알림 · 안 읽은 알림 ${n}건` : '생활경제 알림';
  $('notificationButton').setAttribute('aria-label', label);
  $('notificationButton').title = label;
}
function readNotices(key) {
  const rows = noticeList();
  const ids = rows.filter((r) => !key || r.key === key || !r.unread).map((r) => r.key);
  if (
    !local.set(noticeKey(), {
      day: dateKey,
      ids,
    })
  ) {
    showToast('이 기기에 읽음 상태를 저장할 수 없어요.');
  }
  renderNoticeBadge();
}
export { noticeList, noticeKey, renderNoticeBadge, readNotices };
