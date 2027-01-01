/** N년 전 같은 날(2월 29일이면 28일). */
export function yearsAgo(date: string, years: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dd = Math.min(d, new Date(Date.UTC(y - years, m, 0)).getUTCDate());
  return `${y - years}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}
