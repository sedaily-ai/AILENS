const MINUTE = 60000;

/** 기사 카드의 시각 표시 — "3분 전", "14시간 전", 하루가 지나면 "12월 24일". now가 없으면(서버 화면) 날짜로 쓴다. */
export function postedAgo(publishedAt: string | null | undefined, date: string, now: number | null): string {
  const [, month, day] = date.split('-').map(Number);
  const at = publishedAt ? Date.parse(publishedAt) : NaN;
  if (now === null || Number.isNaN(at)) return `${month}월 ${day}일`;
  const minutes = Math.floor((now - at) / MINUTE);
  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  return `${month}월 ${day}일`;
}
