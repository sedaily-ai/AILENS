import { $, reducedMotion, scrollBehavior } from './format.js';
import { state } from './state.js';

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
export { showToast, animateIn, goTop };
