import { parseLetterBlocks, pollOf, readMinutes, stripMarks } from '@ailens/domain';
import { lensFormatFor, type LensFormat } from '@/shared/constants/lensPerspectives';
import type { CmsLens, HomeBrief } from '@/shared/lib/api/cmsPostTypes';
import { articleSummary } from './articleSummary';

const clean = (text: string) => stripMarks(text.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const sentences = (text: string) => clean(text).split(/(?<=[.!?]["”’)]?)\s+/).filter(Boolean);

/** 단건 응답(4형식 전체) → 홈 대표 기사가 쓰는 값. 문장은 모두 발행된 레터에서 그대로 가져온다. */
export function homeBrief(lens: CmsLens): HomeBrief {
  const of = (format: LensFormat) => lens.lenses.find((item, i) => lensFormatFor(item, i) === format);
  const letter = of('letter'), toon = of('webtoon'), video = of('video');
  const blocks = parseLetterBlocks(letter?.paragraphs, { headline: lens.headline });
  const prose = blocks.flatMap((b) => (b.type === 'lead' || b.type === 'p' ? [b.text] : []));
  const body = prose.flatMap(sentences).slice(0, 2);

  const poll = blocks.map(pollOf).find((found) => found !== null) ?? null;
  const cut = toon?.images?.[0];
  return {
    summary: articleSummary(lens),
    body, poll,
    minutes: readMinutes(prose.join('').length),
    cuts: toon?.images?.length ?? 0,
    cut: cut ? { url: cut.url, caption: stripMarks(cut.caption ?? '') } : null,
    audio: of('podcast')?.media_url || null,
    video: video?.video_url || null,
    videoThumb: video?.thumbnail_url || null,
  };
}
