import { expect, it } from 'vitest';
import { displayHeadline, inlineSegments, letterChapters, markSegments, stripMarks } from '@ailens/domain';
import { plainMarks } from './plainMarks';

const bold = (text: string) => inlineSegments(text).filter((s) => s.kind === 'bold').map((s) => s.text);

it('==강조==를 굵게 풀고 기호를 남기지 않는다', () => {
  expect(bold('노조법 ==28조== 개정')).toEqual(['28조']);
  expect(bold('==**겹친**== 표시')).toEqual(['겹친']);
  expect(markSegments('앞 ==가== 뒤')).toEqual([{ text: '앞 ', bold: false }, { text: '가', bold: true }, { text: ' 뒤', bold: false }]);
  const long = `“${'긴 인용 '.repeat(15)}==핵심== 끝”이라며`;
  expect(inlineSegments(long).map((s) => s.text).join('')).toBe(long.replaceAll('==', ''));
  expect(bold(long)).toEqual(['핵심']);
});

it('짝이 맞지 않는 기호와 수식은 건드리지 않는다', () => {
  for (const text of ['앞 ==짝 없음', 'a == b == c', '==두 줄\n강조==']) expect(stripMarks(text)).toBe(text);
});

it('굵게 쓸 수 없는 곳에서는 기호만 뗀다', () => {
  expect(displayHeadline('산업 | ==28조== 투자')).toBe('28조 투자');
  expect(letterChapters(['◾ ==핵심== 숫자: 왜 ==28조==?'])[0]).toMatchObject({ label: '핵심 숫자', full: '핵심 숫자: 왜 28조?' });
  expect(plainMarks({ a: ['==가=='], url: 'https://x.kr/?a==1==', n: 1, z: null })).toEqual({ a: ['가'], url: 'https://x.kr/?a==1==', n: 1, z: null });
});
