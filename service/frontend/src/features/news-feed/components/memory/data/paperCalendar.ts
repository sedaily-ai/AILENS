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

/** 그날 1면이 없으면 가장 가까운 발행일(같은 거리면 앞날). 보관 목록보다 뒤의 날짜는 알 수 없어 그대로 돌려주고, 앞뒤 7일 안에 없으면 null. */
export function nearestPaper(date: string): string | null {
  if (date.slice(0, 7) > keys[keys.length - 1]) return date;
  for (let gap = 0; gap <= 7; gap++) {
    for (const step of gap ? [-gap, gap] : [0]) {
      const day = new Date(Date.parse(date + 'T00:00:00Z') + step * 86_400_000).toISOString().slice(0, 10);
      if ((months[day.slice(0, 7)] ?? 0) & (1 << (Number(day.slice(8)) - 1))) return day;
    }
  }
  return null;
}

/** 그날 1면, 없으면 그 앞의 가장 가까운 발행일. 14일 안에 없으면 null. 보관 목록보다 뒤의 날짜는 그대로 돌려준다. */
export function previousPaper(date: string): string | null {
  if (date.slice(0, 7) > keys[keys.length - 1]) return date;
  for (let gap = 0; gap <= 14; gap++) {
    const day = new Date(Date.parse(date + 'T00:00:00Z') - gap * 86_400_000).toISOString().slice(0, 10);
    if ((months[day.slice(0, 7)] ?? 0) & (1 << (Number(day.slice(8)) - 1))) return day;
  }
  return null;
}

// 실제 보관된 날짜만 공개한다. 보관 범위 밖 실시간 조회와 휴간일의 대체 지면은 제외한다.
export function archivedDates() {
  const days: string[] = [];
  for (const month of keys) {
    for (let n = 1; n <= 31; n++) {
      if (months[month] & (1 << (n - 1))) days.push(month + '-' + String(n).padStart(2, '0'));
    }
  }
  return days;
}

export function archivedPaper(date: string) {
  return date.slice(0, 7) <= keys[keys.length - 1] ? nearestPaper(date) : null;
}
