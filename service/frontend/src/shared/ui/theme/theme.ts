const key = 'lens-theme';
const legacyKey = 'mylens-v4-theme';

// 첫 페인트 전에 기존 MY LENS 선택도 읽는다. 저장소가 막혀 있어도 현재 탭은 동작한다.
export const themeBootstrap = `(() => {
  const root = document.documentElement;
  function restore() {
    try {
      const saved = localStorage.getItem('${key}');
      const dark = saved === null
        ? localStorage.getItem('${legacyKey}') === '"dark"'
        : saved === 'dark';
      root.dataset.theme = dark ? 'dark' : 'light';
    } catch {}
  }
  restore();
  window.addEventListener('storage', e => {
    if (e.key === null || e.key === '${key}' || e.key === '${legacyKey}') restore();
  });
})();`;

export function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem(key, next);
  } catch {
    // 비공개 탐색 등 저장할 수 없는 환경
  }
}

export function syncTheme(host: HTMLElement) {
  const root = document.documentElement;
  const update = () => { host.dataset.theme = root.dataset.theme || 'light'; };
  update();
  const observer = new MutationObserver(update);
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
