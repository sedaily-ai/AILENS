// API 채널 이름은 웹툰으로 유지한다. 상세에서 실제 이미지 수로 형식을 구분한다.
export function visualFormat(count: number) {
  if (count === 1) return { name: '카드뉴스', amount: '1장' };
  if (count > 1) return { name: '웹툰', amount: count + '컷' };
  return { name: '카드·웹툰', amount: '준비 중' };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 한국 시간 기준의 기사 발행 시각. Hermes에서도 마이크로초가 붙은 ISO를 읽는다. */
export function articleTimeKst(value?: string | null): string | null {
  if (!value) return null;
  const time = Date.parse(value.replace(/(T\d{2}:\d{2}:\d{2})\.\d+/, '$1'));
  if (!Number.isFinite(time)) return null;
  const d = new Date(time + 9 * 3600 * 1000);
  return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
