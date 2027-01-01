import { LENS_FORMATS, lensFormatFor, type LensFormat } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';

/** 실제로 볼 수 있는 형식만, 늘 같은 순서로. 상세를 못 받은 글은 읽기만 남긴다. */
export function readyFormats(post: CmsLens): LensFormat[] {
  const has = new Set((post.lenses ?? []).map(lensFormatFor));
  const { brief } = post;
  return LENS_FORMATS.filter((f) => f === 'letter' || (has.has(f) && !!(f === 'webtoon' ? brief?.cut : f === 'podcast' ? brief?.audio : brief?.video)));
}

/** 최신 지면을 먼저 놓고, 같은 날짜 안에서만 네 형식을 갖춘 글을 앞세운다. 동순위는 기존 지면 순서다. */
export function completeFirst(posts: CmsLens[]): CmsLens[] {
  const complete = (post: CmsLens) => readyFormats(post).length === LENS_FORMATS.length;
  return [...posts].sort((a, b) =>
    (b.date ?? '').localeCompare(a.date ?? '') || Number(complete(b)) - Number(complete(a)));
}
