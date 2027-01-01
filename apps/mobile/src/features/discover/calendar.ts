/** 날짜는 한국 발행일 문자열로 유지하고 달력 계산에만 UTC를 쓴다. */
export function calendarMonth(date: string) {
  const [year, month] = date.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const previous = new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
  const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const days = Array.from({ length: count }, (_, i) => date.slice(0, 8) + String(i + 1).padStart(2, '0'));
  return { year, month, offset: first.getUTCDay(), days, previous, next };
}
