import { DATA } from './catalog.js';
import {
  $,
  pad,
  scrollBehavior,
  dateKey,
  maxPins,
  tiles,
  tileById,
  eventById,
  calcIds,
  isEligibleEvent,
} from './format.js';
import { state } from './state.js';
import { groupTiles, calendarEvents } from './context.js';
import { noticeList, readNotices } from './notices.js';
import { applyTheme, showToast, goTop } from './appearance.js';
import { syncHomeSections, fitHero } from './dashboard.js';
import { renderDashboard, navigate, selectTopic, shiftTopic } from './navigation.js';
import { closeDialog } from './dialog.js';
import { openBrief, openTopic, refreshSnapshot } from './reports.js';
import { openCalculator, updateCalculator, saveCalc, switchCalcTab } from './calculatorForm.js';
import { openProfile, resetProfile, saveProfile } from './preferences.js';
import { commitPins, togglePin, openReplacement, openPinEditor, updateDraftPins } from './pins.js';
import { openInfo } from './help.js';
import { openNotices, mailSettings, openMenu } from './inbox.js';
import { chooseCalendarDate, changeMonth, renderCalendar } from './calendarView.js';
import { openCalendarEvent, openEventPicker } from './calendar.js';
import { downloadCalendar, downloadEvent } from './calendarExport.js';
import { accountRefresh, openAccount, accountSave, accountApply, accountLogout } from './account.js';

function dismissDialog() {
  const parent = state.dialogParent;
  state.dialogParent = null;
  if (parent?.mode === 'notices') {
    openNotices(state.noticeFilter);
    return;
  }
  if (parent?.mode === 'brief') {
    state.profileDraft = null;
    openBrief(parent.id);
    return;
  }
  if (parent?.mode === 'event') {
    openCalendarEvent(parent.id);
    return;
  }
  if (parent?.mode === 'calc' && state.calcDraft) {
    openCalculator(parent.id, true);
    return;
  }
  closeDialog();
}
function handleAction(button) {
  const action = button.dataset.do;
  const id = button.dataset.id || '';
  const eventId = button.dataset.event || '';
  switch (action) {
    case 'nav': {
      if ($('dialog').open) closeDialog();
      if (id === 'calendar') chooseCalendarDate(dateKey);
      navigate(id);
      break;
    }
    case 'toggleBrief':
      state.briefOpen = !state.briefOpen;
      syncHomeSections();
      if (state.briefOpen) requestAnimationFrame(fitHero);
      break;
    case 'toggleTopics':
      state.topicsOpen = !state.topicsOpen;
      syncHomeSections();
      break;
    case 'radarFilter': {
      if (state.activeMenu !== 'home' || state.radarFilter === id) return;
      state.radarFilter = id;
      state.manualTopic = false;
      const list = groupTiles();
      state.selected = id === 'all' && state.homeTiles === tiles ? DATA.meta.defaultTopic : list[0].id;
      renderDashboard(false);
      break;
    }
    case 'showAll':
      navigate('home', {
        keep: true,
        scroll: false,
      });
      $('radarSection').scrollIntoView({
        behavior: scrollBehavior,
        block: 'start',
      });
      break;
    case 'menu':
      openMenu();
      break;
    case 'theme':
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      if (state.dialogMode === 'menu') openMenu();
      break;
    case 'info':
      openInfo();
      break;
    case 'noticeFilter':
      openNotices(id);
      $('dialogBody').querySelector('[aria-pressed="true"]').focus();
      break;
    case 'noticeItem': {
      const item = noticeList().find((row) => row.key === button.dataset.key);
      if (!item) {
        openNotices(state.noticeFilter);
        break;
      }
      readNotices(item.key);
      if (item.eventId) openCalendarEvent(item.eventId);
      else openTopic(item.id);
      state.dialogParent = {
        mode: 'notices',
      };
      break;
    }
    case 'readAll':
      readNotices();
      openNotices(state.noticeFilter);
      break;
    case 'mailSettings':
      mailSettings();
      break;
    case 'mailOn':
      mailSettings(true);
      break;
    case 'mailOff':
      mailSettings(false);
      break;
    case 'notices':
      openNotices();
      break;
    case 'top':
      goTop();
      break;
    case 'prevBrief':
      shiftTopic(-1);
      break;
    case 'nextBrief':
      shiftTopic(1);
      break;
    case 'detail':
      openTopic(id || state.selected);
      break;
    case 'profile':
      openProfile(id);
      break;
    case 'account':
      openAccount();
      break;
    case 'accountSave':
      accountSave();
      break;
    case 'accountRetry':
      accountRefresh();
      break;
    case 'accountApply':
      accountApply();
      break;
    case 'accountLogout':
      accountLogout();
      break;
    case 'saveProfile':
      saveProfile();
      break;
    case 'resetProfile':
      resetProfile();
      break;
    case 'calc': {
      const target = calcIds.includes(id)
        ? id
        : calcIds.includes(state.selected)
          ? state.selected
          : 'interest';
      if (state.activeMenu !== 'calendar') selectTopic(target);
      openCalculator(target);
      break;
    }
    case 'calcTab':
      switchCalcTab(id);
      break;
    case 'saveCalc':
      saveCalc();
      break;
    case 'presetRent':
      $('calcRentPrincipal').value = String(Number(button.dataset.value));
      updateCalculator();
      break;
    case 'presetExchange': {
      const v = tileById.get('market').values;
      $('calcExchangeRate').value = String(v.exchangeRate);
      $('calcReferenceRate').value = String(v.previousExchangeRate);
      updateCalculator();
      break;
    }
    case 'swapExchange': {
      const value = $('calcExchangeRate').value;
      $('calcExchangeRate').value = $('calcReferenceRate').value;
      $('calcReferenceRate').value = value;
      updateCalculator();
      break;
    }
    case 'pin':
      togglePin(id);
      break;
    case 'briefPin': {
      if (!state.pins.includes(id) && state.pins.length >= maxPins) {
        openReplacement(id);
        break;
      }
      const oldScroll = $('dialogBody').scrollTop;
      const wasPinned = state.pins.includes(id);
      commitPins(wasPinned ? state.pins.filter((pin) => pin !== id) : [...state.pins, id]);
      openBrief(id);
      $('dialogBody').scrollTop = oldScroll;
      showToast(wasPinned ? '고정을 해제했어요.' : '상단에 고정했어요.');
      break;
    }
    case 'editPins':
      openPinEditor();
      break;
    case 'draftPin':
      if (state.draftPins.includes(id)) state.draftPins = state.draftPins.filter((pin) => pin !== id);
      else if (state.draftPins.length < maxPins) state.draftPins.push(id);
      else {
        updateDraftPins(true);
        break;
      }
      updateDraftPins();
      break;
    case 'clearPins':
      state.draftPins = [];
      updateDraftPins();
      break;
    case 'savePins': {
      const next = state.draftPins.slice();
      closeDialog();
      commitPins(next, '고정 요약을 저장했어요.');
      break;
    }
    case 'replacePin': {
      if (!state.pendingPin || !tileById.has(state.pendingPin)) break;
      const replacement = state.pendingPin;
      const next = state.pins.map((pin) => (pin === id ? replacement : pin));
      state.pendingPin = null;
      closeDialog();
      commitPins(next, `${tileById.get(replacement).name} · 고정 관심사를 교체했어요.`);
      break;
    }
    case 'related':
      closeDialog();
      state.topicsOpen = true;
      syncHomeSections();
      requestAnimationFrame(() =>
        $('newsSection').scrollIntoView({
          behavior: scrollBehavior,
          block: 'start',
        }),
      );
      break;
    case 'refresh':
      refreshSnapshot();
      break;
    case 'calendar': {
      const target = eventById.get(eventId);
      if ($('dialog').open) closeDialog();
      chooseCalendarDate(target?.date || dateKey);
      navigate('calendar');
      break;
    }
    case 'calendarToday':
      chooseCalendarDate(dateKey);
      renderCalendar();
      break;
    case 'prevMonth':
      changeMonth(-1);
      break;
    case 'nextMonth':
      changeMonth(1);
      break;
    case 'day': {
      state.calDay = Number(button.dataset.day);
      renderCalendar();
      $('calendarGrid').querySelector(`[data-day="${state.calDay}"]`)?.focus({
        preventScroll: true,
      });
      break;
    }
    case 'event':
      openCalendarEvent(eventId);
      break;
    case 'chooseEvent':
      openEventPicker(eventId);
      break;
    case 'downloadChoice':
      downloadEvent(state.selectedEventId);
      break;
    case 'downloadEvent':
      downloadEvent(eventId);
      break;
    case 'downloadMonth': {
      const prefix = `${state.calYear}-${pad(state.calMonth + 1)}-`;
      const events = calendarEvents().filter(
        (event) => event.date.startsWith(prefix) && isEligibleEvent(event),
      );
      downloadCalendar(events, `MYLENS_${state.calYear}_${pad(state.calMonth + 1)}_경제일정`);
      break;
    }
    case 'close':
      dismissDialog();
      break;
  }
}
export { dismissDialog, handleAction };
