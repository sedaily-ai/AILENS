import { expect, it } from 'vitest';
import { articleBody } from './articleBody';

const letter = { label: '레터', question: '어떤 변화인가요?', bullets: ['실제 요약입니다.'] };
it('uses the published text without display markup for article JSON-LD', () => {
  const text = articleBody({ context: '주요 내용', headline: '새 소식',
    lenses: [{ ...letter, paragraphs: ['**실제 본문** 내용입니다.', '두 번째 문단입니다.'] }] });
  expect(text).toContain('실제 본문 내용입니다.');
  expect(text).toContain('두 번째 문단입니다.');
  expect(text).not.toContain('**');
});
it('keeps published questions and answers when the letter has no paragraphs', () => {
  expect(articleBody({ context: '', headline: '제목', lenses: [letter] })).toBe('어떤 변화인가요? 실제 요약입니다.');
});
