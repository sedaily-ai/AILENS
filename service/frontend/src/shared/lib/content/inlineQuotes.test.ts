import { expect, it } from 'vitest';
import { inlineSegments } from '@ailens/domain';

const bold = (text: string) => inlineSegments(text).filter((s) => s.kind === 'bold').map((s) => s.text);
const long = '가'.repeat(70);

it('긴 인용 뒤의 "이라며 "를 인용으로 읽지 않는다', () => {
  expect(bold(`관계자는 "${long}"이라며 "앞으로가 문제"라고 말했다`)).toEqual(['"앞으로가 문제"']);
  expect(bold(`관계자는 “${long}”면서도 “신중하겠다”고 했다`)).toEqual(['“신중하겠다”']);
});
it('글자는 하나도 빠지지 않고, 짝이 맞지 않으면 굵게 하지 않는다', () => {
  const text = `"${long}"이라며 "짧은 말"`;
  expect(inlineSegments(text).map((s) => s.text).join('')).toBe(text);
  expect(bold('그는 "좋다"와 27" 화면')).toEqual([]);
});
