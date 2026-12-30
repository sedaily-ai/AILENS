import { DATA } from './catalog.js';
import { $, esc, weekNames, eventById, dateParts, formatDate, isEligibleEvent } from './format.js';
import { icon, pic } from './icons.js';
import { badge } from './availability.js';
import { state } from './state.js';
import { resolveTile, resolveEvent, calendarEvents } from './context.js';
import { externalLink } from './dashboard.js';
import { openDialog } from './dialog.js';
import { updateCalculator } from './calculatorForm.js';

function openCalendarEvent(id) {
  const event = resolveEvent(eventById.get(id));
  if (!event) return;
  state.dialogParent = null;
  const model = resolveTile(event.topic);
  const available = isEligibleEvent(event);
  const body = `<div class="dialog-notice"><span class="kind ${event.real ? 'live' : 'example'}">${event.real ? '확인된 일정' : '예시'}</span><span>${event.real ? '확인된 일정입니다.' : '예시 일정입니다.'} 실제 날짜는 공식 기관에서 확인하세요.</span></div>
    <div class="dialog-topic">
      ${pic(event.topic, 'large')}
      <div>
        <h3>${esc(event.title)}</h3>
        <p>${formatDate(event.date, 'full')} · ${esc(event.dday)}</p>
      </div>
    </div>
    <div class="brief-text">
      <h3>일정 확인</h3>
      <p>${esc(event.description)}</p>
    </div>
    <div class="brief-tip">
      <strong>${icon('calendar')}내 캘린더에 추가</strong>
      <p>${available ? `${formatDate(event.date, 'full')}의 종일 일정 파일이 생성됩니다. 내려받은 .ics 파일을 열어 사용하는 캘린더에 가져오세요.` : '기준일 또는 현재 기기의 한국 날짜보다 이전인 일정은 내려받을 수 없습니다.'}</p>
    </div>
    <div class="brief-extra">
      ${externalLink(event.provider, '공식 기관에서 확인', 'text-button')}
      <button class="text-button" data-do="detail" data-id="${event.topic}">${esc(model.name)} ${model.calc ? '계산기' : '보고서'} 보기 ${icon('right')}</button>
    </div>
    <p class="source-note">${esc(DATA.meta.calendarNotice)}</p>`;
  const fixed = `<div class="dialog-footer">
    <button class="btn" data-do="chooseEvent" data-event="${event.id}">다른 일정 선택</button>
    <button class="btn primary" data-do="downloadEvent" data-event="${event.id}" ${available ? '' : 'disabled'}>${icon('download')}일정 받기 (.ics)</button>
  </div>`;
  openDialog('경제 일정 상세', body, 'event', fixed);
}
function openEventPicker(preferredId = '') {
  const previousMode = state.dialogMode;
  if (previousMode === 'brief')
    state.dialogParent = {
      mode: 'brief',
      id: state.selected,
    };
  else if (previousMode === 'event')
    state.dialogParent = {
      mode: 'event',
      id: preferredId,
    };
  else if (previousMode === 'calculate') {
    if (!updateCalculator()) {
      $('calculatorForm').reportValidity();
      return;
    }
    state.dialogParent = {
      mode: 'calc',
      id: state.calcTopic,
    };
  } else state.dialogParent = null;
  const eligible = calendarEvents().filter(isEligibleEvent);
  const availableIds = new Set(eligible.map((event) => event.id));
  const preferred = availableIds.has(preferredId) ? preferredId : '';
  const featuredIds = Array.from(
    new Set([preferred, ...DATA.meta.featuredEvents].filter((id) => availableIds.has(id))),
  );
  const featured = featuredIds.map((id) => eligible.find((event) => event.id === id));
  const others = eligible.filter((event) => !featuredIds.includes(event.id));
  state.selectedEventId = preferred || featured[0]?.id || others[0]?.id || '';
  const option = (
    event,
  ) => `<label class="event-option${event.id === state.selectedEventId ? ' chosen' : ''}">
    <input type="radio" name="eventChoice" value="${event.id}" ${event.id === state.selectedEventId ? 'checked' : ''}>
    <span>
      <strong>${esc(event.title)}</strong>
      <small>${esc(event.date)} (${weekNames[dateParts(event.date).weekday]}) · ${esc(DATA.providers[event.provider]?.name || '공식 기관 확인')}</small>
    </span>
    <em class="${event.kind}">${esc(event.dday)}</em>
  </label>`;
  const body = `<div class="dialog-notice">${badge(false)}<span>날짜를 직접 입력할 필요가 없어요. 까치가 미리 준비한 주요 일정에서 골라 주세요.</span></div>
    ${preferredId && !preferred ? '<p class="field-help up">선택하신 일정은 이미 지난 날짜라서 제외했습니다.</p>' : ''}
    ${featured.length ? `<h3 class="event-group-title">${icon('spark')}까치가 고른 주요 일정</h3><div class="event-options">${featured.map(option).join('')}</div>` : ''}
    ${others.length ? `<h3 class="event-group-title">${icon('calendar')}다른 일정과 마감</h3><div class="event-options">${others.map(option).join('')}</div>` : ''}
    ${!eligible.length ? '<div class="empty-box">현재 날짜 이후에 준비된 일정이 없습니다. 지난 일정은 내려받지 않도록 제외했어요.</div>' : ''}
    <p class="source-note">${esc(DATA.meta.calendarNotice)}</p>
    <p class="source-note">파일을 연 뒤 원하는 캘린더에 가져오세요. 자동으로 캘린더를 변경하거나 알림을 예약하지 않습니다.</p>`;
  const fixed = `<div class="event-selection" id="eventSelection" role="status"></div>
    <div class="dialog-footer">
      <button class="btn" data-do="close">취소</button>
      <button class="btn primary" data-do="downloadChoice" id="downloadChoice" ${state.selectedEventId ? '' : 'disabled'}>${icon('download')}일정 받기 (.ics)</button>
    </div>`;
  openDialog('일정·마감 추가', body, 'eventPicker', fixed);
  updateEventSelection();
}
function updateEventSelection() {
  const event = resolveEvent(eventById.get(state.selectedEventId));
  $('dialogBody')
    .querySelectorAll('.event-option')
    .forEach((label) => {
      label.classList.toggle('chosen', label.querySelector('input').checked);
    });
  if (!event || !isEligibleEvent(event)) {
    $('eventSelection').textContent = '선택할 수 있는 예정 일정이 없습니다.';
    $('downloadChoice').disabled = true;
    return;
  }
  $('downloadChoice').disabled = false;
  $('eventSelection').innerHTML = `선택한 일정 · <strong>${esc(event.date)} ${esc(event.title)}</strong>`;
}
export { openCalendarEvent, openEventPicker, updateEventSelection };
