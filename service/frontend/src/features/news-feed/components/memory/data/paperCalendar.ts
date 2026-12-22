import masks from './paperMonths.json';

// Each bit marks an archived front page, starting with day 1 at bit 0.
const months: Record<string, number> = masks;
const keys = Object.keys(months).sort();

export function drawDate(current: string, today: string) {
  const available = keys.filter(m => m <= today.slice(0, 7));
  const start = Math.floor(Math.random() * available.length);
  for (let i = 0; i < available.length; i++) {
    const month = available[(start + i) % available.length];
    const days = [];
    for (let d = 1; d <= 31; d++) {
      if (!(months[month] & (1 << (d - 1)))) continue;
      const day = month + '-' + String(d).padStart(2, '0');
      if (day !== current && day <= today) days.push(day);
    }
    if (days.length) return days[Math.floor(Math.random() * days.length)];
  }
}

export function anniversaries(date: string) {
  const bit = 1 << (Number(date.slice(8)) - 1);
  const matches = keys.filter(m => m.endsWith(date.slice(4,7)) && m !== date.slice(0,7) && (months[m] & bit));
  if (matches.length < 3) return [];
  return [matches[0], matches[Math.floor(matches.length / 2)], matches[matches.length - 1]].map(m => {
    const year = Number(m.slice(0,4));
    const gap = year - Number(date.slice(0,4));
    return { year, date: m + date.slice(7), title: Math.abs(gap) + (gap < 0 ? '년 전의 1면' : '년 뒤의 1면') };
  });
}

// Skip gaps in the archive when scrolling. Leave newer dates to the live lookup.
export function scrollTarget(target: string, step: number) {
  const last = keys[keys.length - 1];
  if (target.slice(0, 7) > last) return target;
  const cursor = new Date(target);
  while (cursor.getTime() >= Date.UTC(1960, 7, 1)) {
    const day = cursor.toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    if (month > last || (months[month] & (1 << (cursor.getUTCDate() - 1)))) return day;
    if (!months[month]) cursor.setUTCMonth(cursor.getUTCMonth() + (step > 0 ? 1 : 0), step > 0 ? 1 : 0);
    else cursor.setUTCDate(cursor.getUTCDate() + step);
  }
  return '1960-08-01';
}
