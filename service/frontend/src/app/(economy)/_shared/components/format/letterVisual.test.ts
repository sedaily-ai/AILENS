import { expect, it } from 'vitest';
import { visualFor } from './letterVisual';
import type { LetterVisual } from '@/shared/lib/api/cmsPostTypes';

const examples: [LetterVisual['kind'], string[]][] = [
  ['bars', ['수도권은 25%', '비수도권은 5%']],
  ['metric', ['연구용역비 2억 원']],
  ['timeline', ['2029년 7월 준공', '2037년 8월 준공']],
  ['compare', ['특별법 제정', '개별 법률 개정']],
  ['steps', ['대상자 선정', '서류 제출', '최종 심사']],
];

it.each(examples)('%s는 근거가 일치하는 문단에만 표시한다', (kind, items) => {
  const anchor = items.join(', ') + '입니다.';
  const candidate = { kind, items, anchor };
  expect(visualFor([candidate], anchor)).toEqual(candidate);
  expect(visualFor([candidate], anchor + ' 정정')).toBeUndefined();
  expect(visualFor([{...candidate, items: ['새 내용']}], anchor)).toBeUndefined();
});

it('기존 레터와 잘못된 응답은 본문만 남긴다', () => {
  expect(visualFor(undefined, '')).toBeUndefined();
  for (const items of [['수도권은 125%', '서울은 5%'], ['수도권은 -1%', '서울은 5%'], ['수도권은 1%']]) {
    const anchor = items.join(', ');
    expect(visualFor([{ kind: 'bars', items, anchor }], anchor)).toBeUndefined();
  }
});
