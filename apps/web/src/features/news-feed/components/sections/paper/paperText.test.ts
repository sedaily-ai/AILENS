import { expect, test } from 'vitest';
import { deckLines, fitParas, fullPaperDate, paperHeadline } from './paperText';

test('지면 제목과 부제만 조판에 맞춰 정리한다', () => {
  expect(paperHeadline('📈  시장  전망')).toBe('시장 전망');
  expect(deckLines(' ■ 첫째 ■  ■ 둘째 ')).toEqual(['첫째', '둘째']);
  expect(deckLines(null)).toEqual([]);
});

test('본문이 칸을 넘으면 온전한 문장까지만 싣는다', () => {
  const original = ['첫 문장. 다음 문장!', '끝'];
  expect(fitParas(original, 6)).toEqual({ take: ['첫 문장.'], rest: ['다음 문장!', '끝'] });
  expect(fitParas(original, 0)).toEqual({ take: [], rest: original });
  expect(fitParas(original, 100)).toEqual({ take: original, rest: [] });
});

test('연도 전환과 날짜 미지정 표기', () => {
  expect(fullPaperDate('2027-01-01')).toBe('2027년 1월 1일 금요일');
  expect(fullPaperDate()).toBe('');
});
