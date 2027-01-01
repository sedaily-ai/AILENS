import { lensFormatFor } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';

// "핵심 요약" 불릿 — 실제 lens 데이터 기반이며 인용하기 쉬운 리스트·통계를 상단에 둔다(AI 답변엔진 노출에 유리).
// 우선순위는 레터(0) → 팟캐스트(2) → 영상(3) → 웹툰(1)(LENS_FORMATS 인덱스 기준). 레터는 [핵심 요약] 전용 불릿이 있어 카드만 보고도 이해된다.
// 웹툰 컷 캡션은 그림과 함께 볼 때만 뜻이 완결되므로 레터가 비었을 때의 폴백으로만 쓴다.
const SUMMARY_BULLET_FORMAT_ORDER = ['letter', 'podcast', 'video', 'webtoon'] as const;

function coreSummaryBullets(lens: CmsLens): string[] {
  for (const format of SUMMARY_BULLET_FORMAT_ORDER) {
    const item = lens.lenses?.find((value, index) => lensFormatFor(value, index) === format);
    const bullets = item?.bullets?.filter((b) => b && b.trim());
    if (bullets && bullets.length > 0) return bullets.slice(0, 4);
  }
  return [];
}

/** 'LENS 요약' 한 줄. 기사 페이지와 홈이 같은 문장을 보이도록 여기서만 고른다. 제목과 같으면 보일 필요가 없어 null. */
export function articleSummary(lens: CmsLens): string | null {
  const summary = coreSummaryBullets(lens)[0] || lens.context?.replace(/^[■▪◼][ \t]*/gm, '');
  return summary && summary !== lens.headline ? summary : null;
}
