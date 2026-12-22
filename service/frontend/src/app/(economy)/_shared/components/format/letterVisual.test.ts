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

it('일별 금액은 지표명과 연속된 날짜를 확인한다', () => {
  const items = ['15일 89조 7882억 원', '16일 87조 9927억 원', '17일 87조 3127억 원'];
  const anchor = '예탁금은 ' + items.join(', ');
  const visual: LetterVisual = { kind: 'timeline', items, anchor, subject: '예탁금' };
  expect(visualFor([visual], anchor)).toEqual(visual);
  expect(visualFor([{ ...visual, subject: '거래액' }], anchor)).toBeUndefined();
  expect(visualFor([{ ...visual, subject: undefined }], anchor)).toBeUndefined();
  const gap = anchor.replace('17일', '18일');
  expect(visualFor([{ ...visual, anchor: gap, items: [...items.slice(0,2), '18일 87조 3127억 원'] }], gap)).toBeUndefined();
});
