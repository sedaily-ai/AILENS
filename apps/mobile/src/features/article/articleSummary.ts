import type { LensPost } from '@ailens/api-client';

// 웹 기사와 같은 순서로 한 줄을 고른다. 본문이 없는 레터의 불릿은 본문 자체다.
export function articleSummary({ lenses, headline, context }: Pick<LensPost, 'lenses' | 'headline' | 'context'>) {
  const letter = lenses?.find(item => item.label === '레터');
  for (const label of ['레터', '팟캐스트', '영상', '웹툰']) {
    const item = lenses?.find(entry => entry.label === label);
    const line = item?.bullets?.find(value => value?.trim())?.trim();
    if (line) return line === headline.trim() || (!letter?.paragraphs?.length && letter?.bullets?.some(b => b.trim() === line)) ? null : line;
  }
  const fallback = context?.replace(/^[■▪◼][ \t]*/gm, '').trim();
  return fallback && fallback !== headline.trim() ? fallback : null;
}
