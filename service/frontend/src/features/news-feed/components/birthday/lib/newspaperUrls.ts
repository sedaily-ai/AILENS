import { SITE_URL } from '@/shared/constants/site';

export const NEWSPAPER_BASE = '/timemachine-newspaper';
/** 날짜로 정해진 원본 사진 주소. 올리면 바로 보이고, 없으면 404다. */
export function newspaperImageUrl(date: string) {
  const [year, month] = date.split('-');
  return `${NEWSPAPER_BASE}/img/${year}/${month}/${date.replaceAll('-', '')}.jpg`;
}
/** 신문 미리보기는 축소된 사본을 전송하고, 확대 화면은 원본을 쓴다. width는 next.config의 images.deviceSizes 중 하나여야 한다(기본 1024). */
export function newspaperPreviewUrl(date: string, width: number = 1024) {
  const original = `${SITE_URL}${newspaperImageUrl(date)}`;
  return `/_next/image?url=${encodeURIComponent(original)}&w=${width}&q=75`;
}
/** 표시 폭이 기기마다 다른 카드용 반응형 srcset — 모바일(≈48vw)은 480·640을, 넓은 화면은 768·1024를 받는다. widths는 next.config의 images.deviceSizes 값. */
export function newspaperPreviewSrcSet(date: string, widths: readonly number[] = [480, 640, 768, 1024]) {
  return widths.map((w) => `${newspaperPreviewUrl(date, w)} ${w}w`).join(', ');
}
