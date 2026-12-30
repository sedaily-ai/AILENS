import { $, reducedMotion, scrollBehavior } from './format.js';
import { icon } from './icons.js';
import { local, state } from './state.js';

function applyTheme(value, persist = true) {
  state.theme = value === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = state.theme;
  const dark = state.theme === 'dark';
  $('themeButton').innerHTML = icon(dark ? 'sun' : 'moon') + (dark ? '라이트 모드' : '다크 모드');
  const label = dark ? '라이트 테마로 전환' : '다크 테마로 전환';
  $('themeButton').title = label;
  $('themeButton').setAttribute('aria-label', label);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#0b1721' : '#ffffff';
  if (persist) local.set('theme', state.theme);
}
function showToast(message) {
  if ($('dialog').open) {
    clearTimeout(state.dialogToastTimer);
    $('dialogToast').textContent = message;
    $('dialogToast').hidden = false;
    state.dialogToastTimer = setTimeout(() => ($('dialogToast').hidden = true), 4100);
    return;
  }
  clearTimeout(state.toastTimer);
  $('toastMessage').textContent = message;
  $('toast').classList.add('show');
  state.toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4400);
}
function animateIn(element) {
  if (reducedMotion) return;
  element.classList.remove('switch-in');
  void element.offsetWidth;
  element.classList.add('switch-in');
}
function goTop() {
  window.scrollTo({
    top: 0,
    behavior: scrollBehavior,
  });
}
export { applyTheme, showToast, animateIn, goTop };
