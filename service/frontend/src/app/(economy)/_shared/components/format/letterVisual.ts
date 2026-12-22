import type { LetterVisual } from '@/shared/lib/api/cmsPostTypes';

export const visualLabel = {
  metric: '핵심 숫자',
  bars: '비율 비교',
  timeline: '시기별로 보기',
  compare: '나란히 보기',
  steps: '진행 순서',
};

export const percent = /^([^\d+~%−-]+?)(100|[1-9]?\d(?:\.\d+)?)%$/;
export const datePrefix = /^((?:19|20)\d{2}년(?: *(?:1[0-2]|[1-9])월)?|(?:[1-9]|[12]\d|3[01])일 )/;
const dailyPoint = /^([1-9]|[12]\d|3[01])일 +[1-9]\d*(?:,\d{3})*(?:\.\d+)? *(?:조 *\d+억|조|억|만) *원$/;
export const quantity = /(?<![\d.,+−-])(?:약 |최대 |최소 )?\d+(?:,\d{3})*(?:\.\d+)?(?:%|배|조 *원|억 *원|만 *원|명|건|개|GW|년)$/;

export function visualFor(candidates: LetterVisual[] | undefined, text: string) {
  if (!Array.isArray(candidates)) return;
  return candidates.slice(0, 2).find((v) => {
    if (!v || v.anchor !== text || !Array.isArray(v.items)) return false;
    const { items } = v;
    if (!items.length || items.length > 4 || new Set(items).size !== items.length) return false;
    let rest = text.replaceAll('**', '');
    for (const item of items) {
      if (typeof item !== 'string' || item.length < 3 || item.length > 60) return false;
      const index = rest.indexOf(item);
      if (index < 0) return false;
      rest = rest.slice(index + item.length);
    }
    switch (v.kind) {
      case 'metric': return items.length === 1 && quantity.test(items[0]);
      case 'bars': return items.length >= 2 && items.every(item => percent.test(item));
      case 'timeline': {
        if (v.subject === undefined) return items.length >= 2 && items.every(item => item.includes('년') && datePrefix.test(item));
        const days = items.map(item => Number(item.match(dailyPoint)?.[1]));
        return typeof v.subject === 'string' && v.subject.length >= 3 && v.subject.length <= 18 &&
          text.includes(v.subject) && days.length >= 3 && days.every((day, i) => day === days[0] + i);
      }
      case 'compare': return items.length === 2;
      case 'steps': return items.length >= 2;
      default: return false;
    }
  });
}
