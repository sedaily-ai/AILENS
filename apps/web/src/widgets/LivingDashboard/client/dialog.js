import { root, signal } from './scope.js';
import { $ } from './format.js';
import { state } from './state.js';

function openDialog(title, body, mode = 'normal', fixed = '', drawer = false) {
  if (signal.aborted) return;
  const dialog = $('dialog');
  if (!dialog.open) {
    state.lastFocus = root.activeElement;
    document.body.classList.add('living-modal-open');
  }
  state.dialogMode = mode;
  dialog.dataset.mode = mode;
  dialog.classList.toggle('drawer', drawer);
  $('dialogTitle').textContent = title;
  $('dialogBody').innerHTML = body;
  $('dialogFixed').innerHTML = fixed;
  $('dialogToast').hidden = true;
  if (!dialog.open) dialog.showModal();
  $('dialogBody').scrollTop = 0;
  $('dialogClose').focus({
    preventScroll: true,
  });
}
function closeDialog() {
  if ($('dialog').open) $('dialog').close();
  document.body.classList.remove('living-modal-open');
  state.dialogMode = '';
  state.pendingPin = null;
  state.dialogParent = null;
  state.profileDraft = null;
  state.calcDraft = null;
  state.calcInputs = {};
  clearTimeout(state.dialogToastTimer);
  $('dialogToast').hidden = true;
  if (state.lastFocus && state.lastFocus.isConnected)
    state.lastFocus.focus({
      preventScroll: true,
    });
  state.lastFocus = null;
  $('dialogBody').innerHTML = '';
  $('dialogFixed').innerHTML = '';
}
export { openDialog, closeDialog };
