import { expect, it } from 'vitest';
import { reporterLabel } from './reporterLabel';

it('실제 이름이 있을 때만 기자 표기를 만든다', () => {
  expect(reporterLabel('홍길동')).toBe('홍길동 기자');
  expect(reporterLabel('홍길동, 김철수,이영희')).toBe('홍길동·김철수·이영희 기자');
  expect(reporterLabel('홍길동 기자 hong@example.com')).toBe('홍길동 기자');
  expect(reporterLabel('뉴욕=홍길동 특파원')).toBe('뉴욕=홍길동 특파원');
  expect(reporterLabel('')).toBeNull();
  expect(reporterLabel(undefined)).toBeNull();
});

it('기자가 아닌 필자에게 기자를 붙이지 않는다', () => {
  expect(reporterLabel('홍길동 가나증권 선임연구원')).toBe('홍길동 가나증권 선임연구원');
  expect(reporterLabel('디지털뉴스부')).toBe('디지털뉴스부');
  expect(reporterLabel('서울경제')).toBe('서울경제');
});
