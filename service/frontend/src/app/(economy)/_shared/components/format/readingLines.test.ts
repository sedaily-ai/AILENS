import { expect, it } from 'vitest';
import { focusParts, readingLines } from './readingLines';

const lead = '정부는 구체적인 계획을 심의를 거쳐 발표하겠다고 밝혔습니다. ';
it.each([['“', '”'], ['"', '"'], ['「', '」']])('인용 안의 여러 문장은 붙이고 발언자까지 포함한다 %s', (a, b) => {
  const quote = '관계자는 ' + a + '계획을 준비하고 있다. 여러 기관의 의견을 듣고 있다.' + b + '고 설명했습니다. ';
  const last = '발표 예정일은 23일입니다.';
  const text = lead + quote + last;
  expect(readingLines(text)).toEqual([lead, quote, last]);
  expect(readingLines(text).join('')).toBe(text);
});

it('미완성 인용, 강조 서식, 짧은 문단은 유지한다', () => {
  for (const text of ['짧습니다. 유지합니다.', '“' + lead.repeat(4), '**' + lead.repeat(4) + '**']) {
    expect(readingLines(text)).toEqual([text]);
  }
});

it('수치와 조건을 문장 안에서 한 번만 강조하고 앞뒤 맥락을 유지한다', () => {
  const text = '최대 24개월간';
  const line = '신규 고객에게 최대 24개월간 수수료를 면제합니다.';
  const parts = focusParts(line, text)!;
  expect(parts.before + parts.text + parts.after).toBe(line);
  expect(focusParts(line.repeat(2), text)).toBeUndefined();
  expect(focusParts(line, '최대 12개월간')).toBeUndefined();
  expect(focusParts('**' + line + '**', text)).toBeUndefined();
});
