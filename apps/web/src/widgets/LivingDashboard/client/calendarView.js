import { DATA } from './catalog.js';
import {
  $,
  esc,
  pad,
  dateKey,
  weekNames,
  dateParts,
  formatDate,
  isoDate,
  downloadDateFloor,
  isEligibleEvent,
} from './format.js';
import { icon } from './icons.js';
import { state } from './state.js';
import { calendarEvents } from './context.js';

function chooseCalendarDate(key) {
  const date = dateParts(key);
  state.calYear = date.year;
  state.calMonth = date.month - 1;
  state.calDay = date.day;
}
function changeMonth(step) {
  const next = new Date(Date.UTC(state.calYear, state.calMonth + step, 1));
  state.calYear = next.getUTCFullYear();
  state.calMonth = next.getUTCMonth();
  state.calDay = 1;
  renderCalendar();
}
function eventInfo(event) {
  const { year, month, day, weekday } = dateParts(event.date);
  const provider = DATA.providers[event.provider]?.name || '';
  const date = `${year}. ${month}. ${day}. (${weekNames[weekday]})`;
  const caption = event.provider === 'fed' ? '미국 현지 기준' : provider;
  return `<span class="event-info">
      <span class="event-name">
        <strong>${esc(event.title)}</strong>
        <em class="${event.kind === 'deadline' ? 'due' : ''}">${esc(event.dday)}</em>
      </span>
      <small><time datetime="${esc(event.date)}">${date}</time>${caption ? ' · ' + esc(caption) : ''}</small>
    </span>`;
}
function agendaRow(event) {
  const available = isEligibleEvent(event);
  return `<div class="agenda-item">
    <button class="agenda-open" data-do="event" data-event="${esc(event.id)}" aria-label="${esc(event.title + ', ' + formatDate(event.date, 'full') + ' 일정 상세 보기')}">
      <span class="agenda-date">${formatDate(event.date, 'compact')}</span>
      <span>
        <strong>${esc(event.title)}</strong>
        <small>${event.provider === 'fed' ? '미국 현지 기준' : esc(DATA.providers[event.provider]?.name || '자세히 보기')}</small>
      </span>
    </button>
    <button class="icon-button agenda-download" data-do="downloadEvent" data-event="${esc(event.id)}" ${available ? '' : 'disabled'} aria-label="${esc(event.title)} ${available ? '.ics 다운로드' : '지난 일정, 다운로드 불가'}" title="${available ? '내 캘린더에 추가 (.ics 다운로드)' : '지난 일정은 다운로드할 수 없습니다.'}">
      ${icon('download')}
    </button>
  </div>`;
}
function renderCalendar() {
  const events = calendarEvents();
  const first = new Date(Date.UTC(state.calYear, state.calMonth, 1)).getUTCDay();
  const count = new Date(Date.UTC(state.calYear, state.calMonth + 1, 0)).getUTCDate();
  state.calDay = Math.min(state.calDay, count);
  const prefix = `${state.calYear}-${pad(state.calMonth + 1)}-`;
  const selectedKey = isoDate(state.calYear, state.calMonth, state.calDay);
  $('monthTitle').textContent = `${state.calYear}년 ${state.calMonth + 1}월`;
  const featured = events.filter((event) => DATA.meta.featuredEvents.includes(event.id) && isEligibleEvent(event));
  $('calendarRecommendations').closest('.calendar-recommend').hidden = !featured.length;
  $('calendarRecommendations').innerHTML = featured
    .map((event) => {
      return `<button class="recommended-event" data-do="event" data-event="${esc(event.id)}">
      ${eventInfo(event)}
      ${icon('right')}
    </button>`;
    })
    .join('');
  let html = '';
  for (let i = 0; i < first; i++) html += '<span aria-hidden="true"></span>';
  for (let day = 1; day <= count; day++) {
    const key = isoDate(state.calYear, state.calMonth, day);
    const weekday = new Date(Date.UTC(state.calYear, state.calMonth, day)).getUTCDay();
    const daily = events.filter((event) => event.date === key);
    const event = daily.find((item) => item.kind === 'deadline') || daily[0];
    const label = `${state.calMonth + 1}월 ${day}일 ${weekNames[weekday]}요일${daily.length ? ', ' + daily.map((item) => item.title).join(', ') : ''}`;
    html += `<button class="cal-day ${key === selectedKey ? 'selected' : ''} ${key === dateKey ? 'today' : ''} ${key < dateKey ? 'past' : ''} ${weekday === 0 ? 'sun' : weekday === 6 ? 'sat' : ''}" data-do="day" data-day="${day}" aria-pressed="${key === selectedKey}" aria-label="${esc(label)}"${key === dateKey ? ' aria-current="date"' : ''}>
      <span class="day-number">${day}</span>
      ${event ? `<span class="cal-tag ${event.kind}">${esc(event.short)}${daily.length > 1 ? ' +' + (daily.length - 1) : ''}</span>` : ''}
    </button>`;
  }
  $('calendarGrid').innerHTML = html;
  const daily = events.filter((event) => event.date === selectedKey);
  const monthEvents = events.filter((event) => event.date.startsWith(prefix));
  const upcoming = monthEvents.filter((event) => event.date > selectedKey);
  const earlier = monthEvents.filter((event) => event.date < selectedKey);
  const others = upcoming.concat(earlier);
  const downloadable = monthEvents.filter(isEligibleEvent);
  $('agendaTitle').textContent = formatDate(selectedKey, 'weekday');
  $('agendaCaption').textContent = `${selectedKey === dateKey ? '오늘 · ' : ''}일정 ${daily.length}건`;
  $('agendaContent').innerHTML = `
    <div class="agenda-list">
      ${daily.length ? daily.map(agendaRow).join('') : '<div class="empty-box">선택한 날짜에 등록된 일정이 없어요.</div>'}
    </div>
    <div class="agenda-divider"></div>
    <h3>이달의 다른 일정</h3>
    <div class="agenda-list">
      ${others.length ? others.map(agendaRow).join('') : '<div class="empty-box">이달에 등록된 다른 일정이 없습니다.</div>'}
    </div>
    ${downloadable.length ? `<button class="btn primary full calendar-download-all" data-do="downloadMonth">${icon('download')}이달 일정 ${downloadable.length}건 받기 (.ics)</button>` : '<p class="source-note">이달에 내려받을 수 있는 예정 일정이 없습니다.</p>'}`;
  const later = downloadDateFloor() > dateKey;
  $('calendarNote').textContent =
    `${formatDate(dateKey, 'full')} 기준. ${DATA.meta.calendarNotice}${later ? ' 현재 기기의 한국 날짜보다 이전인 일정은 다운로드에서 제외됩니다.' : ''}`;
}
export { eventInfo, chooseCalendarDate, changeMonth, renderCalendar };
