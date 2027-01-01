import './observations.js';
import { root, signal, listen } from './scope.js';
import { renderNews } from './news.js';
import { openTravel } from './travel.js';
import { mountToday } from '../../../features/living-economy/today.js';
import { DATA } from './catalog.js';
import { prefetchTown } from './town.js';
import { $ } from './format.js';
import { validNumber, local, normalizedProfile, restorePins, storedConditions, state, account } from './state.js';
import { recalculate } from './ranking.js';
import { noticeKey, renderNoticeBadge } from './notices.js';
import { showToast } from './appearance.js';
import { setupStaticUI, updateNavigation, fitHero, renderAgent } from './dashboard.js';
import { navigate, currentRoute, renderDashboard, rerenderAll, shiftTopic } from './navigation.js';
import { closeDialog } from './dialog.js';
import { dismissDialog, handleAction } from './actions.js';
import { saveConditions } from './forms.js';
import { openBrief } from './reports.js';
import { updateCalculator } from './calculatorForm.js';
import { updateProfilePreview, saveProfile } from './preferences.js';
import { openNotices, mailSettings } from './inbox.js';
import { updateEventSelection } from './calendar.js';
import { compareAccount } from './accountState.js';
import { initAccount, openAccount } from './account.js';

listen($('topicFocus'), 'select-condition', event=>{
  const {district,housingDistrict,principal,currentRate,loanType,mode,townMetric} = event.detail;
  const {stockCode,stockMetric,currency,yenAmount,dollars,exchangeFeeRate,basket} = event.detail;
  if (basket && Object.keys(basket).length && Object.values(basket).every(n=>Number.isInteger(n) && n>=1 && n<=100)) {
    event.detail.saved = local.set('groceries',{basket});
    renderDashboard(false);
    return;
  }
  if (Object.hasOwn(DATA.stocks,stockCode) && ['profit','revenue','disclosure'].includes(stockMetric)) {
    event.detail.saved = local.set('stock-metric',stockMetric) && saveConditions({...state.profile,stockCode});
    return;
  }
  if (currency==='JPY' && Number.isInteger(yenAmount) && yenAmount>0 && yenAmount<=1000000000 && validNumber('exchangeFeeRate',exchangeFeeRate)) {
    event.detail.saved = saveConditions({...state.profile,currency,yenAmount,exchangeFeeRate});
    return;
  }
  if (validNumber('dollars',dollars) && validNumber('exchangeFeeRate',exchangeFeeRate)) {
    event.detail.saved = saveConditions({...state.profile,currency:'USD',dollars,exchangeFeeRate});
    return;
  }
  let patch;
  if (Object.hasOwn(DATA.districts,district) && ['fuel','commute','parking'].includes(townMetric)) {
    if (townMetric==='commute' && !DATA.districts[district].place) return;
    patch = {district};
  } else if (['sale','rent'].includes(mode) && Object.hasOwn(DATA.housing,housingDistrict)) {
    patch = {housingDistrict};
  } else if (mode==='loan' && validNumber('principal',principal) && validNumber('currentRate',currentRate) && ['fixed','variable'].includes(loanType)) {
    patch = {principal,currentRate,loanType};
  }
  if (!patch) return;
  const saved = patch.district ? local.set('town-metric',townMetric) : local.set('housing-mode',mode);
  event.detail.saved = saved && saveConditions({...state.profile,...patch});
});
listen($('topicFocus'), 'briefing-topic', event=>{
  state.newsIds = event.detail;
  if (state.activeMenu==='home') renderNews();
});
listen(root, 'townchange', (event) => updateTownView(event.detail));
function updateTownView(district) {
  if (district === state.profile.district) {
    const brief =
      state.dialogMode === 'brief' && ['parking', 'commute', 'fuel'].includes(state.selected)
        ? state.selected
        : null;
    rerenderAll(false);
    if (brief && state.dialogMode === 'brief') openBrief(brief);
  }
  if (state.dialogMode === 'profile') updateProfilePreview();
}
const moreNav = $('livingNav').querySelector('.ml-more-nav');
listen(document, 'pointerdown', event => {
  if (moreNav.open && !event.composedPath().includes(moreNav)) moreNav.open = false;
});
listen(moreNav, 'keydown', event => {
  if (event.key === 'Escape') {
    moreNav.open = false;
    moreNav.querySelector('summary').focus();
  }
});
listen(root, 'click', (event) => {
  if (event.target.closest('.ml-more-nav :is(a,button)')) moreNav.open = false;
  const button = event.target.closest('[data-do]');
  if (!button || button.disabled) return;
  if (button.matches('a') && (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)) return;
  event.preventDefault();
  handleAction(button);
});
$('dialog').addEventListener('cancel', (event) => {
  event.preventDefault();
  dismissDialog();
});
$('dialog').addEventListener('close', () => {
  if (!$('dialog').open) document.body.classList.remove('living-modal-open');
});
$('dialog').addEventListener('click', (event) => {
  if (event.target !== $('dialog')) return;
  const rect = $('dialog').getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  ) {
    dismissDialog();
  }
});
$('dialogBody').addEventListener('input', (event) => {
  if (state.dialogMode === 'calculate') {
    updateCalculator();
  } else if (state.dialogMode === 'profile' && event.target.name !== 'stockCode') {
    updateProfilePreview();
  }
});
$('dialogBody').addEventListener('change', (event) => {
  if (state.dialogMode === 'profile') {
    if (event.target.name === 'stockCode') {
      const code = event.target.value;
      const targetField = $('field_stockTarget');
      if (targetField)
        targetField.value = String(
          state.profileDraft?.stockTargets?.[code] ?? DATA.stocks[code]?.defaultTarget ?? '',
        );
    }
    updateProfilePreview();
  } else if (state.dialogMode === 'eventPicker' && event.target.name === 'eventChoice') {
    updateEventSelection();
  } else if (state.dialogMode === 'calculate') {
    updateCalculator();
  }
});
$('dialogBody').addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.dialogMode === 'profile') saveProfile();
  if (state.dialogMode === 'calculate') updateCalculator();
});
$('radarGrid').addEventListener('keydown', (event) => {
  const button = event.target.closest('.tile-action');
  if (!button) return;
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  if (!keys.includes(event.key)) return;
  const buttons = Array.from($('radarGrid').querySelectorAll('.tile-action'));
  const columns = getComputedStyle($('radarGrid')).gridTemplateColumns.split(' ').length;
  const delta = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
  }[event.key];
  const next = buttons[buttons.indexOf(button) + delta];
  if (next) {
    event.preventDefault();
    next.focus();
  }
});
$('hero').addEventListener(
  'touchstart',
  (event) => {
    if (event.touches.length !== 1 || event.target.closest('button,a')) return;
    state.touchStart = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
      time: Date.now(),
    };
  },
  {
    passive: true,
  },
);
$('hero').addEventListener(
  'touchend',
  (event) => {
    if (!state.touchStart || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - state.touchStart.x;
    const dy = event.changedTouches[0].clientY - state.touchStart.y;
    const elapsed = Date.now() - state.touchStart.time;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6 && elapsed < 700) {
      shiftTopic(dx < 0 ? 1 : -1);
    }
    state.touchStart = null;
  },
  {
    passive: true,
  },
);
$('hero').addEventListener(
  'touchcancel',
  () => {
    state.touchStart = null;
  },
  {
    passive: true,
  },
);
let resizeFrame = 0;
listen(window, 'resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(fitHero);
});
listen(window, 'storage', (event) => {
  if (state.dialogMode === 'profile' || state.dialogMode === 'calculate' || state.dialogMode === 'editPins')
    return;
  if (event.key === 'mylens-v4-profile43') {
    state.hasConditions = !!storedConditions();
    state.profile = normalizedProfile(storedConditions());
    compareAccount();
    if (state.dialogMode === 'account' && account.me) openAccount();
    rerenderAll();
    if (state.dialogMode === 'brief') openBrief(state.selected);
  }
  if (event.key === 'mylens-v4-pins') {
    restorePins();
    rerenderAll();
    if (state.dialogMode === 'brief') openBrief(state.selected);
  }
  if (event.key === 'mylens-v4-' + noticeKey()) {
    renderNoticeBadge();
    if (state.dialogMode === 'notices') openNotices(state.noticeFilter);
  }
  if (event.key === 'mylens-v4-readSignature43') renderAgent();
});
setupStaticUI();
recalculate();
updateNavigation();
renderDashboard(false);
function restoreMenu() {
  const menu = currentRoute();
  if (menu === (state.homePage || state.activeMenu)) return;
  if ($('dialog').open) closeDialog();
  navigate(menu, { restore: true, scroll: false });
}
restoreMenu();
if (location.hash === '#notices') {
  history.replaceState(null, '', '/mylens');
  openNotices();
}
listen(window, 'popstate', restoreMenu);
listen(window, 'hashchange', restoreMenu);
prefetchTown();
const mailLink = new URLSearchParams(location.search).get('settings') === 'email';
initAccount().then(() => {
  if (!signal.aborted && mailLink && !$('dialog').open) mailSettings();
});
// 홈 '까치의 생활경제' 세 번째 칸에서 오면 그 브리핑을 바로 연다.
const brief = new URLSearchParams(location.search).get('brief');
if (brief === 'stock' || brief === 'basket') {
  history.replaceState(null, '', '/mylens#home');
  openBrief(brief);
}
if (new URLSearchParams(location.search).get('login') === 'failed') {
  history.replaceState(null, '', '/mylens#home');
  showToast('로그인을 마치지 못했어요. 로그인 버튼을 눌러 다시 시도해 주세요.');
}
mountToday(root, signal);
openTravel();
signal.addEventListener('abort', () => {
  cancelAnimationFrame(resizeFrame);
  clearTimeout(state.toastTimer);
  clearTimeout(state.dialogToastTimer);
  document.body.classList.remove('living-modal-open');
}, { once: true });
