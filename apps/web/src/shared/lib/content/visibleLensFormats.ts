import { lensFormatFor, parseLensView } from '@/shared/constants/lensPerspectives';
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

// v는 필터 전 원래 슬롯이다. 빈 2번을 누르면 그 자리에 당겨진 3번을 열지 않는다.
export function initialFormatIndex(items: CmsLensItem[], search: string) {
  const visible = visibleLensFormats(items);
  const original = parseLensView(search);
  const preferred = new URLSearchParams(search).get('format');
  const requested = original === null
    ? items.find((item, i) => lensFormatFor(item, i) === preferred)
    : items[original];
  return requested ? Math.max(0, visible.indexOf(requested)) : 0;
}
