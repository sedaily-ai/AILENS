import { DATA } from './catalog.js';
import { $, esc, eventById, formatDate, isEligibleEvent } from './format.js';
import { icon, pic } from './icons.js';
import { state } from './state.js';
import { resolveTile, resolveEvent, calendarEvents } from './context.js';
import { externalLink } from './dashboard.js';
import { eventInfo } from './calendarView.js';
import { openDialog } from './dialog.js';
import { rememberCalculatorFields } from './calculatorForm.js';

function openCalendarEvent(id) {
  const event = resolveEvent(eventById.get(id));
  if (!event) return;
  state.dialogParent = null;
  const model = resolveTile(event.topic);
  const available = isEligibleEvent(event);
  const body = `    <div class="dialog-topic">
      ${pic(event.topic, 'large')}
      <div>
        <h3>${esc(event.title)}</h3>
        <p>${formatDate(event.date, 'full')} · ${esc(event.dday)}${event.real ? '' : ' · 예시'}</p>
      </div>
    </div>
    <div class="brief-text">
      <h3>대상과 일정</h3>
      <p>${esc(event.description)}</p>
    </div>
    <div class="brief-tip">
      <strong>${icon('calendar')}내 캘린더에 추가</strong>
      <p>${available ? '내려받은 .ics 파일을 열고 캘린더에 추가하세요. 알림은 캘린더에서 설정할 수 있어요.' : '기준일 또는 현재 기기의 한국 날짜보다 이전인 일정은 내려받을 수 없습니다.'}</p>
    </div>
    <div class="brief-extra">
      ${externalLink(event.provider, '공식 기관에서 확인', 'text-button')}
      <button class="text-button" data-do="detail" data-id="${event.topic}">${esc(model.name)} ${model.calc ? '계산기' : '보고서'} 보기 ${icon('right')}</button>
    </div>
    <p class="source-note">${esc(DATA.meta.calendarNotice)}</p>`;
  const fixed = `<div class="dialog-footer">
    <button class="btn" data-do="chooseEvent" data-event="${esc(event.id)}">${available ? '일정 더 고르기' : '다른 일정 선택'}</button>
    <button class="btn primary" data-do="downloadEvent" data-event="${esc(event.id)}" ${available ? '' : 'disabled'}>${icon('download')}일정 받기 (.ics)</button>
  </div>`;
  openDialog('경제 일정 상세', body, 'event', fixed);
}
function eventOption(event, preferred) {
  return `<label class="event-choice">
    ${pic(event.topic)}
    ${eventInfo(event)}
    <input type="checkbox" name="eventChoice" value="${esc(event.id)}" ${preferred ? 'checked' : ''}>
    <span class="event-check" aria-hidden="true">${icon('check')}</span>
  </label>`;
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
    rememberCalculatorFields();
    state.dialogParent = {
      mode: 'calc',
      id: state.calcTopic,
    };
  } else state.dialogParent = null;
  const eligible = calendarEvents().filter(isEligibleEvent);
  const preferred = eligible.find((event) => event.id === preferredId);
  const ordered = preferred ? [preferred, ...eligible.filter((event) => event !== preferred)] : eligible;
  const first = ordered.slice(0, 3);
  const remaining = ordered.slice(3);
  const body = eligible.length ? `
    <div class="event-hint">
      <span>${eligible.length > 1 ? '여러 일정을 한 번에 받을 수 있어요.' : '캘린더에 추가할 일정을 선택하세요.'}</span>
      <button type="button" id="clearEvents" data-do="clearEvents" hidden>선택 해제</button>
    </div>
    ${preferredId && !preferred ? '<p class="field-help up">이 일정은 현재 받을 수 없어요. 다른 일정을 골라 주세요.</p>' : ''}
    <div class="event-list">
      ${first.map((event) => eventOption(event, event === preferred)).join('')}
      ${remaining.length ? `<details class="event-more">
        <summary>
          <span class="more-closed">다른 일정 ${remaining.length}개 보기</span>
          <span class="more-open">다른 일정 접기</span>
          <span id="moreSelected"></span>${icon('right')}
        </summary>
        ${remaining.map((event) => eventOption(event, false)).join('')}
      </details>` : ''}
    </div>` : '<div class="empty-box">지금 받을 수 있는 일정이 없어요.</div>';
  const fixed = eligible.length ? `
    <button class="btn primary full" data-do="downloadChoice" id="downloadChoice" disabled>
      ${icon('download')}<span id="eventSelection" aria-live="polite"></span>
    </button>
    <p class="event-guide" id="eventGuide" role="status"></p>` : '';
  openDialog('내 캘린더에 추가', body, 'eventPicker', fixed);
  if (eligible.length) updateEventSelection();
}
function selectedEvents() {
  return Array.from($('dialogBody').querySelectorAll('input[name="eventChoice"]:checked'),
    (input) => resolveEvent(eventById.get(input.value))).filter(isEligibleEvent);
}
function updateEventSelection() {
  const count = selectedEvents().length;
  $('downloadChoice').disabled = count === 0;
  $('eventSelection').textContent = count ? `일정 ${count}개 받기` : '일정을 선택해 주세요';
  $('clearEvents').hidden = !count;
  $('eventGuide').textContent = '받은 .ics 파일을 열어 캘린더에 추가하세요.';
  if ($('moreSelected')) {
    const extra = $('dialogBody').querySelectorAll('.event-more input:checked').length;
    $('moreSelected').textContent = extra ? `· ${extra}개 선택` : '';
  }
}
export { openCalendarEvent, openEventPicker, selectedEvents, updateEventSelection };
