import { notFound, permanentRedirect } from 'next/navigation';
import { lensFormatFor } from '@/shared/constants/lensPerspectives';
import { lensPath } from '@ailens/domain';
import { findLensForChannelSlug } from '@/shared/lib/seo/lens/lensCanonical';

/**
 * 웹툰·영상·오디오 옛 주소는 계속 기사로 연결한다. 새 /watch 시청 경로는 별도다. 같은 기사(lens)의 페이지가 유일한 정본이므로,
 * 옛 주소(/webtoon/{slug}, /video/{slug}, /listen/{slug})로 들어오면 대응하는 기사로 영구 이동(308)한다.
 * 색인·공유된 옛 링크를 살리려고 404가 아니라 이동으로 처리하고, 대응하는 기사가 없으면 실제 404를 준다.
 * 채널 접미사(-video/-podcast/-webtoon)가 붙은 옛 ID도 findLensForChannelSlug가 처리한다.
 */
export async function redirectToLensArticle(rawSlug: string, format?: 'webtoon' | 'podcast' | 'video'): Promise<never> {
  const lens = await findLensForChannelSlug(decodeURIComponent(rawSlug));
  if (lens) {
    const index = !format ? -1 : lens.lenses.findIndex((item, i) => lensFormatFor(item, i) === format);
    permanentRedirect(`${lensPath(lens)}${index >= 0 ? `?v=${index + 1}` : ''}`);
  }
  notFound();
}
