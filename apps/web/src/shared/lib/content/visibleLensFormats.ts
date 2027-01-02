import { LENS_FORMATS, type LensFormat, lensFormatFor, parseLensView } from '@/shared/constants/lensPerspectives';
import type { CmsLensItem } from '@/shared/lib/api/cmsPostTypes';

// 상세 응답 전용. 목록에는 미디어 주소 자체가 없다.
export function visibleLensFormats(items: CmsLensItem[]) {
  return items.filter((item, index) => {
    switch (lensFormatFor(item, index)) {
      case 'webtoon': return item.images?.some(image => image?.url?.trim());
      case 'video': return !!item.video_url?.trim();
      case 'podcast': return !!(item.media_url?.trim() || item.transcript?.trim());
      case 'letter': return !!(item.paragraphs?.some(p => p.trim()) || item.bullets?.some(b => b.trim()));
    }
  });
}

// URL에서 고른 형식을 우선하고, 일반 진입 때만 온보딩 선택을 복원한다.
export function entryFormatIndex(available: LensFormat[], search: string, saved: number | null) {
  const slot = parseLensView(search);
  const named = new URLSearchParams(search).get('format');
  const explicit = slot === null ? named : LENS_FORMATS[slot];
  const preferred = explicit ?? (saved === null ? null : LENS_FORMATS[saved]);
  return Math.max(0, available.findIndex(f => f === preferred));
}

export function initialFormatIndex(items: CmsLensItem[], search: string) {
  const available = visibleLensFormats(items).map(item => lensFormatFor(item, items.indexOf(item)));
  return entryFormatIndex(available, search, null);
}
