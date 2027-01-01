/** 결과를 여는 사람 수. 화면에는 쓰지 않는다. */
const SHOW_PEOPLE = 5;
const SHOW_PERCENT = 30;

/** 투표를 마친 사람에게 보일 결과. show가 null이면 숫자를 보이지 않는다. */
export function pollResult(counts: Record<string, number> | null): { show: 'people' | 'percent' | null; note: string } {
  const total = Object.values(counts ?? {}).reduce((a, b) => a + b, 0);
  if (total < SHOW_PEOPLE) return { show: null, note: '의견 고맙습니다. 결과는 곧 공개할게요.' };
  if (total < SHOW_PERCENT) return { show: 'people', note: '' };
  return { show: 'percent', note: `${total.toLocaleString('ko-KR')}명 참여` };
}
