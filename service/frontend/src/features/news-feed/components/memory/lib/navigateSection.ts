import type { MouseEvent } from 'react';

// Keep the app router's page state when the reader follows an in-page link.
// A bare fragment otherwise leaves a null history entry on return from another page.
export function navigateSection(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const { hash } = event.currentTarget;
  if (!hash) return;
  event.preventDefault();
  if (location.hash !== hash) {
    const oldURL = location.href;
    history.pushState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }));
  }
  const section = document.getElementById(hash.slice(1));
  section?.focus({ preventScroll: true });
  section?.scrollIntoView();
}
