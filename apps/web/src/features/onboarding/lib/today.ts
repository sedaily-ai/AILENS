import { lensPath } from '@ailens/domain';
import { LENS_FORMATS, lensFormatFor } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { visibleLensFormats } from '@/shared/lib/content/visibleLensFormats';

export function todayView(lens: Pick<CmsLens, 'id' | 'date' | 'category' | 'lenses'> | null, index: number) {
  const format = LENS_FORMATS[index];
  const item = lens?.lenses.find((entry, i) => lensFormatFor(entry, i) === format);
  if (!lens || !item || !visibleLensFormats(lens.lenses).includes(item)) return null;
  return { item, href: lensPath(lens) + '?format=' + format };
}
