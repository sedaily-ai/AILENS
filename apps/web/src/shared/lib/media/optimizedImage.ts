// 로컬 public 이미지(/characters/*.webp, /mascot/*.webp 처럼 작은 아바타로 쓰는 그림)를
// Next 이미지 최적화(/_next/image)로 필요한 폭까지만 받는다. 720px·520px 원본을 36~84px 자리에
// 그대로 내려 주면 모바일 첫 화면에서 수백 KB가 그림 크기와 무관하게 버려지고 있었다.
//
// w는 next.config.ts의 images.deviceSizes·imageSizes에 있는 값이어야 한다 — 목록 밖의 w를 요청하면
// /_next/image가 HTTP 400을 돌려준다(newspaperLargeUrl w=1920 사고와 같은 이유).
const CONFIGURED_WIDTHS = [40, 72, 96, 132, 160, 200, 256, 320, 360, 480, 640, 768, 1024, 1280, 1600] as const;

/** targetWidth 이상인 설정 폭 중 가장 작은 값(없으면 가장 큰 값). 지문 크기(3x)까지 선명하게 받도록 호출부가 표시 크기×3을 넘긴다. */
export function snapImageWidth(targetWidth: number): number {
  return CONFIGURED_WIDTHS.find((w) => w >= targetWidth) ?? CONFIGURED_WIDTHS[CONFIGURED_WIDTHS.length - 1];
}

/** 같은 출처(public) 이미지의 최적화 주소. width를 넘기지 않으면 설정 폭으로 맞춘다. */
export function optimizedImageUrl(src: string, targetWidth: number, width: number = snapImageWidth(targetWidth), quality = 75): string {
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality}`;
}
