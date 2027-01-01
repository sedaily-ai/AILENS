import { LENS_FORMATS, lensFormatFor, type LensFormat } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';

/** 실제로 볼 수 있는 형식만, 늘 같은 순서로. 상세를 못 받은 글은 읽기만 남긴다. */
export function readyFormats(post: CmsLens): LensFormat[] {
  const has = new Set((post.lenses ?? []).map(lensFormatFor));
  const { brief } = post;
  return LENS_FORMATS.filter((f) => f === 'letter' || (has.has(f) && !!(f === 'webtoon' ? brief?.cut : f === 'podcast' ? brief?.audio : brief?.video)));
}

/**
 * 네 형식을 모두 갖춘 글을 앞에, 빠진 형식이 있는 글을 뒤에 둔다(홈의 첫 기사가 되는 순서).
 * 두 묶음 안에서는 지면 순서 그대로이고, 갖춘 글이 없으면 전체가 지면 순서다. 글을 빼지는 않는다.
 */
export function completeFirst(posts: CmsLens[]): CmsLens[] {
  const complete = (post: CmsLens) => readyFormats(post).length === LENS_FORMATS.length;
  return [...posts.filter(complete), ...posts.filter((post) => !complete(post))];
}
