'use client';

import { toggleTheme } from './theme';

export function ThemeButton({ compact = false }: { compact?: boolean }) {
  return (
    <button className="lens-theme" type="button" onClick={toggleTheme}>
      <span className="to-dark" title="다크 모드">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.7 14.1A9 9 0 0 1 9.9 3.3a9 9 0 1 0 10.8 10.8Z" /></svg>
        <span className={compact ? 'sr-only' : undefined}>다크 모드</span>
      </span>
      <span className="to-light" title="라이트 모드">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
        <span className={compact ? 'sr-only' : undefined}>라이트 모드</span>
      </span>
    </button>
  );
}
