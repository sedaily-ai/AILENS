import { articleTimeKst } from '@ailens/domain';
export { visualFormat } from '@ailens/domain';

/** 'YYYY-MM-DD' 또는 ISO → '10월 14일'. 파싱 실패 시 원문. */
export function dateLabel(value?: string | null): string {
  if (!value) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${Number(m[2])}월 ${Number(m[3])}일` : value;
}

/**
 * ISO(UTC) → KST '2026.10.14 08:55'. 웹 kstDateTimeLabel 과 같은 표기.
 * 백엔드가 마이크로초(.186826)를 주는데 Hermes Date 가 이를 못 읽을 수 있어 소수부를 떼고 파싱한다.
 * 시각이 없거나 파싱 실패 시 date('YYYY-MM-DD')만 '2026.10.14' 로 돌려준다.
 */
export function kstDateTime(iso?: string | null, fallbackDate?: string | null): string {
  const timestamp = articleTimeKst(iso);
  if (timestamp) return timestamp;
  const m = fallbackDate ? /^(\d{4})-(\d{2})-(\d{2})/.exec(fallbackDate) : null;
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
}

/**
 * ISO(UTC) → "방금 / 12분 전 / 3시간 전 / 어제 / 10월 14일". 하루 넘게 지난 글은 날짜로 보여 준다.
 * 파싱에 실패하면 date('YYYY-MM-DD')로, 그것도 없으면 빈 문자열을 돌려준다.
 */
export function relativeTime(iso?: string | null, fallbackDate?: string | null, now: number = Date.now()): string {
  const t = iso ? Date.parse(iso.replace(/\.\d+/, '')) : NaN;
  if (!Number.isNaN(t)) {
    const min = Math.floor((now - t) / 60000);
    if (min < 1) return '방금';
    if (min < 60) return `${min}분 전`;
    const hour = Math.floor(min / 60);
    if (hour < 24) return `${hour}시간 전`;
    if (hour < 48) return '어제';
  }
  return dateLabel(iso ?? fallbackDate);
}

export function mediaClock(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

/** 트랙 정보가 늦게 오는 동안에는 기존 가로형 플레이어 크기를 유지한다. */
export function videoRatio(size?: { width: number; height: number } | null): number {
  if (!size || size.width <= 0 || size.height <= 0) return 16 / 9;
  const ratio = size.width / size.height;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 16 / 9;
}

/** 화면에 렌더링할 때만 짧은 한글 단어 안에서 줄이 바뀌지 않게 한다. */
export function headlineForScreen(title: string) {
  return title.replace(/[가-힣]+/g, word => word.length > 8 ? word : word.split('').join('\u2060'));
}
