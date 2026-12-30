import { DATA } from './catalog.js';
import { esc, tileById } from './format.js';
import { state } from './state.js';

const ICONS = {
  moon: '<path d="M20.7 14.1A9.1 9.1 0 0 1 9.9 3.3 9.1 9.1 0 1 0 20.7 14.1Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 5-2 6-2.7 8a1 1 0 0 0 1 1.3h15.4a1 1 0 0 0 1-1.3C20 14 18 13 18 8ZM10 21h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  info: '<circle cx="12" cy="12" r="9.2"/><path d="M12 11v5m0-9v.4"/>',
  star: '<path d="M11.1 3.5a1 1 0 0 1 1.8 0l2.5 5.1 5.6.8a1 1 0 0 1 .6 1.7l-4 3.9.9 5.5a1 1 0 0 1-1.5 1l-5-2.7-5 2.7a1 1 0 0 1-1.5-1l.9-5.5-4-3.9A1 1 0 0 1 3 9.4l5.6-.8Z"/>',
  edit: '<path d="m15 5 4 4M4 20l4.3-1L21 6.3a1.6 1.6 0 0 0 0-2.3l-1-1a1.6 1.6 0 0 0-2.3 0L5 15.7 4 20Z"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  external: '<path d="M8 6h10v10m0-10L6 18"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  checkcircle: '<circle cx="12" cy="12" r="9.3"/><path d="m7.5 12 3 3 6-6"/>',
  spark:
    '<path d="M10 3C11.3 9 13 10.7 19 12c-6 1.3-7.7 3-9 9-1.3-6-3-7.7-9-9 6-1.3 7.7-3 9-9ZM19 1c.6 3 1.5 4 4.5 4.5C20.5 6 19.6 7 19 10c-.6-3-1.5-4-4.5-4.5C17.5 5 18.4 4 19 1Z" fill="currentColor" stroke="none"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6.3M20 5v6h-6"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m4 0h2m-8 3h2"/>',
  swap: '<path d="M4 8h16l-4-4m4 12H4l4 4"/>',
  settings:
    '<path d="M4 6h6m4 0h6M4 12h2m4 0h10M4 18h10m4 0h2"/><circle cx="12" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  calc: '<rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M8 7h8M8 12h.1m3.9 0h.1m3.9 0h.1M8 16h.1m3.9 0h.1m3.9 0h.1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  bolt: '<path d="M13.5 2 4 14h7l-1 8 10-13h-7Z"/>',
  location: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  chart: '<path d="M3 20h18M5 16v-4m6 4V9m6 7V6M4 8l6-4 5 2 5-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
  shield:
    '<path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5Z"/><path d="m9 15 6-7"/><circle cx="9" cy="8.5" r="1"/><circle cx="15" cy="14.5" r="1"/>',
  basket:
    '<path d="M3 9h18l-2 10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L3 9ZM7 9l4-6m6 6-4-6M8 13l1 4m3-4v4m4-4-1 4"/>',
  exchange:
    '<path d="M3 7h16l-4-4M21 17H5l4 4"/><path d="M14.5 9.5c-.5-.7-1.4-1-2.5-1-3 0-3 3.5 0 3.5s3 3.5 0 3.5c-1.2 0-2-.4-2.5-1M12 7v10"/>',
  receipt: '<path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM8 8h8m-8 4h3m1 3 2 2 3-4"/>',
  searchChart: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5M7 13v-3m3.5 3V7m3.5 6V9"/>',
  file: '<path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v6h5M8 12h7m-7 4h5"/>',
  train:
    '<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 4v7M8 14h.1m7.9 0h.1M8 18l-3 4m11-4 3 4m-12-2h10"/>',
  parking: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M9 17V7h4a3 3 0 1 1 0 6H9"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M2 21h15M4 11h11m0 2h2q2 0 2 2v2a1.5 1.5 0 0 0 3 0V9l-4-5m1 2v4h3M7 7h5"/>',
  house: '<path d="m3 11 9-8 9 8m-16-1v11h14V10M10 21v-7h4v7"/>',
  home: '<path d="m3 11 9-8 9 8m-16-1v11h14V10M10 21v-7h4v7"/>',
  wallet:
    '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M16 10h5v5h-5a2.5 2.5 0 0 1 0-5ZM6 5l10-3 2 3"/>',
};
const DUOTONE = {
  shield: `
    <path d="M12 2.2 20 5v6c0 5-4.1 8.8-8 10.8C8.1 19.8 4 16 4 11V5Z" fill="var(--icon-paper)"/>
    <path d="M12 2.2 20 5v6c0 5-4.1 8.8-8 10.8V2.2Z" fill="var(--icon-fill)" stroke="none"/>
    <path d="M12 2.2 20 5v6c0 5-4.1 8.8-8 10.8C8.1 19.8 4 16 4 11V5Z"/>
    <path d="m9 15 6-7" stroke="var(--icon-teal)" stroke-width="2"/>
    <circle cx="9" cy="8.5" r="1.15" fill="currentColor" stroke="none"/>
    <circle cx="15" cy="14.5" r="1.15" fill="currentColor" stroke="none"/>`,
  basket: `
    <path d="M6.3 9 10 3M17.7 9 14 3"/>
    <path d="M3.5 9.5h17l-1.8 9a2 2 0 0 1-2 1.6H7.3a2 2 0 0 1-2-1.6Z" fill="var(--icon-fill)"/>
    <rect x="2" y="8" width="20" height="3.5" rx="1.5" fill="var(--icon-paper)"/>
    <path d="M8.3 14.2 9 17.3m3-3.1v3.1m3.7-3.1-.7 3.1" stroke="var(--icon-ink)"/>`,
  exchange: `
    <path d="M3 6.2h13L13 3M21 17.8H8l3 3" stroke="var(--icon-teal)" stroke-width="2"/>
    <circle cx="8.2" cy="13.6" r="5.5" fill="var(--icon-paper)"/>
    <path d="M5.1 11.8 6.7 15.7l1.5-3.9 1.5 3.9 1.5-3.9M5 13.8h6.4" stroke-width="1.15"/>
    <circle cx="15.8" cy="10.4" r="5.5" fill="var(--icon-fill)"/>
    <path d="M17.7 8.6c-.5-.5-1-.7-1.9-.7-2.2 0-2.2 2.5 0 2.5 2.3 0 2.3 2.5 0 2.5-.8 0-1.5-.2-1.9-.7M15.8 7v6.8" stroke-width="1.25"/>`,
  receipt: `
    <path d="M5 3h14v17.5l-3.5-1.8-3.5 1.8-3.5-1.8L5 20.5Z" fill="var(--icon-paper)"/>
    <path d="M8 7h8M8 10.5h5"/>
    <circle cx="16.5" cy="15.5" r="5.1" fill="var(--icon-fill)" stroke="var(--icon-teal)"/>
    <path d="m14 15.5 1.7 1.7 3-3.4" stroke-width="1.8"/>`,
  chart: `
    <path d="M3 20.5h18"/>
    <rect x="4" y="12" width="3.7" height="6" rx="1" fill="var(--icon-fill)" stroke="none"/>
    <rect x="10.2" y="9" width="3.7" height="9" rx="1" fill="var(--icon-teal)" stroke="none"/>
    <rect x="16.4" y="6" width="3.7" height="12" rx="1" fill="currentColor" stroke="none"/>
    <path d="M3.5 8.7 9 4.5l4.8 1.7L19.6 2.5M16 2.5h3.6v3.3"/>`,
  searchChart: `
    <circle cx="10.4" cy="10.4" r="7.6" fill="var(--icon-paper)"/>
    <path d="m16 16 5 5" stroke-width="2.7"/>
    <path d="M7 13.6v-3m3.4 3V7m3.5 6.6V9" stroke="var(--icon-teal)" stroke-width="2.4"/>
    <path d="M5.3 6.9a6 6 0 0 1 5-2.6" stroke="var(--icon-fill)" stroke-width="1.5"/>`,
  file: `
    <path d="M6 2.8h8.4L20 8.4V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2Z" fill="var(--icon-paper)"/>
    <path d="M14 3v6h6" fill="var(--icon-fill)"/>
    <path d="M8 12.7h8M8 16.5h5" stroke="var(--icon-teal)" stroke-width="1.9"/>
    <path d="M8 8h2"/>`,
  calendar: `
    <rect x="3" y="4.8" width="18" height="16.4" rx="3" fill="var(--icon-paper)"/>
    <path d="M6 4.8h12a3 3 0 0 1 3 3v2.4H3V7.8a3 3 0 0 1 3-3Z" fill="var(--icon-fill)"/>
    <path d="M7.2 2.5v4.1m9.6-4.1v4.1M3 10.2h18"/>
    <rect x="7" y="13" width="3.2" height="3.2" rx=".8" fill="var(--icon-teal)" stroke="none"/>
    <circle cx="16.2" cy="16.4" r="2.9" fill="var(--icon-fill)" stroke="var(--icon-teal)"/>
    <path d="M16.2 15v1.5l1 .6" stroke-width="1.1"/>`,
  train: `
    <rect x="4.5" y="2.5" width="15" height="15.7" rx="4.2" fill="var(--icon-paper)"/>
    <path d="M5 6.3h14v5.2H5Z" fill="var(--icon-fill)" stroke="none"/>
    <path d="M5 6.3h14M5 11.5h14M12 6.3v5.2M8 18.2l-2.8 3.3m10.8-3.3 2.8 3.3M7 20.5h10"/>
    <circle cx="8.4" cy="14.8" r="1.1" fill="var(--icon-teal)" stroke="none"/>
    <circle cx="15.6" cy="14.8" r="1.1" fill="var(--icon-teal)" stroke="none"/>`,
  parking: `
    <rect x="3" y="3" width="18" height="18" rx="5.3" fill="var(--icon-paper)"/>
    <path d="M14.6 3H16a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-1.4Z" fill="var(--icon-fill)" stroke="none"/>
    <rect x="3" y="3" width="18" height="18" rx="5.3"/>
    <path d="M9 17V7h4a3.1 3.1 0 1 1 0 6.2H9" stroke-width="2.2"/>
    <circle cx="18" cy="18" r="2" fill="var(--icon-teal)" stroke="none"/>`,
  fuel: `
    <path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16Z" fill="var(--icon-paper)"/>
    <rect x="6.5" y="5.7" width="6" height="4.2" rx="1" fill="var(--icon-fill)" stroke="var(--icon-teal)" stroke-width="1.3"/>
    <path d="M2.5 21h14M15 12.5h1.5a2 2 0 0 1 2 2V17a1.5 1.5 0 0 0 3 0V8.8L18 4.4M19.5 6.4v3.5h2"/>
    <path d="M9.5 12.2c-1.1 1.7-2.2 2.8-2.2 4a2.2 2.2 0 1 0 4.4 0c0-1.2-1.1-2.3-2.2-4Z" fill="var(--icon-teal)" stroke="none"/>`,
  house: `
    <path d="M5 9.7 12 4l7 5.7V21H5Z" fill="var(--icon-paper)"/>
    <path d="M3 11 12 3l9 8" stroke-width="2"/>
    <path d="M9.4 21v-6.6h5.2V21Z" fill="var(--icon-fill)" stroke="var(--icon-teal)"/>
    <path d="M16.8 6.8V3.5h2.4V9" fill="var(--icon-fill)"/>
    <circle cx="12" cy="10.2" r="1.7" fill="var(--icon-teal)" stroke="none"/>`,
};
function icon(name, extra = '') {
  return `<svg class="icon ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
}
function pic(id, size = '', context = state.profile) {
  const tile = tileById.get(id);
  if (!tile) return '';
  if (id === 'stock') {
    const stock = DATA.stocks[context.stockCode];
    return `<span class="topic-icon stock ${stock.icon} ${size}" aria-hidden="true">
      <svg class="icon" viewBox="0 0 28 28" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2.8" y="6.1" width="19.2" height="19.2" rx="5.3" fill="var(--icon-ink)"/>
        <text x="12.4" y="20.2" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="${stock.mark.length > 1 ? 9.3 : 13.5}" fill="var(--icon-paper)">${esc(stock.mark)}</text>
        <circle cx="20.8" cy="7.4" r="6.1" fill="var(--icon-fill)" stroke="var(--icon-soft)" stroke-width="1.5"/>
        <path d="m17.8 9.2 2.2-2.1 1.5 1.1 2.4-3M21 5.2h2.9v2.9" stroke="var(--icon-ink)" stroke-width="1.3"/>
      </svg>
    </span>`;
  }
  return `<span class="topic-icon ${tile.color} ${size}" aria-hidden="true">
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DUOTONE[tile.icon] || ICONS[tile.icon] || ICONS.info}</svg>
  </span>`;
}
export { ICONS, icon, pic };
