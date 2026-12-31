import { DATA } from './catalog.js';
import { $, dateKey, eventById, formatDate, nextDate, isEligibleEvent, safeUrl } from './format.js';
import { state } from './state.js';
import { resolveEvent } from './context.js';
import { showToast } from './appearance.js';

function escapeICS(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}
function foldICS(line) {
  const encoder = new TextEncoder();
  let result = '',
    current = '',
    length = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (length + bytes > 75) {
      result += current + '\r\n';
      current = ' ';
      length = 1;
    }
    current += character;
    length += bytes;
  }
  return result + current;
}
function eventICS(event) {
  const provider = DATA.providers[event.provider];
  const url = provider ? safeUrl(provider.url) : '';
  const timestamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const uidPart =
    event.topic === 'stock' || event.topic === 'disclosure'
      ? state.profile.stockCode
      : event.topic === 'fuel'
        ? state.profile.district
        : '';
  const description = [
    event.description,
    '기준일: ' + formatDate(dateKey, 'full'),
    '까치 · 생활경제 AI · MY LENS',
    DATA.meta.calendarNotice,
    url ? '공식 확인: ' + url : '',
  ]
    .filter(Boolean)
    .join('\n');
  const lines = [
    'BEGIN:VEVENT',
    'UID:' + encodeURIComponent(event.id + '-' + event.date + '-' + uidPart) + '@mylens.sedaily.com',
    'DTSTAMP:' + timestamp,
    'DTSTART;VALUE=DATE:' + event.date.replace(/-/g, ''),
    'DTEND;VALUE=DATE:' + nextDate(event.date).replace(/-/g, ''),
    'SUMMARY:' + escapeICS((event.real ? '[MY LENS] ' : '[MY LENS 예시] ') + event.title),
    'DESCRIPTION:' + escapeICS(description),
    'TRANSP:TRANSPARENT',
    'STATUS:TENTATIVE',
  ];
  if (url) lines.push('URL:' + url);
  lines.push('END:VEVENT');
  return lines;
}
function downloadCalendar(events, filename) {
  const seen = new Set();
  const valid = events
    .filter((event) => {
      if (!isEligibleEvent(event) || seen.has(event.id)) return false;
      seen.add(event.id);
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!valid.length) {
    showToast('지난 일정은 저장할 수 없어요. 예정된 일정을 선택해 주세요.');
    return false;
  }
  try {
    let lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//KKACHI//MY LENS 4.4//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + escapeICS('MY LENS 경제 달력'),
    ];
    valid.forEach((event) => {
      lines = lines.concat(eventICS(event));
    });
    lines.push('END:VCALENDAR');
    const content = lines.map(foldICS).join('\r\n') + '\r\n';
    const blob = new Blob([content], {
      type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename.replace(/[\\/:*?"<>|]/g, '_') + '.ics';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    const message = `일정 ${valid.length}개를 담은 .ics 파일을 만들었어요. 캘린더에서 열어 주세요.`;
    const guide = $('eventGuide');
    if (guide) guide.textContent = message;
    else showToast(message);
    return true;
  } catch {
    showToast('일정 파일을 생성할 수 없습니다. 브라우저 다운로드 설정을 확인하세요.');
    return false;
  }
}
function downloadEvent(id) {
  const event = resolveEvent(eventById.get(id));
  if (!event) {
    showToast('일정 정보를 찾을 수 없습니다.');
    return false;
  }
  return downloadCalendar([event], `MYLENS_${event.date}_${event.title}`);
}
export { downloadCalendar, downloadEvent };
