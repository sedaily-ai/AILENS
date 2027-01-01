import { expect, it } from 'vitest';
import { availableYears, yearCards } from './journey';

it('지면 그림이나 카드가 있는 해만 중복 없이 고를 수 있다', () => {
  const years = availableYears({ 1992: 1, 2026: 3 });
  expect(years).toEqual([...new Set(years)].sort((a, b) => a - b));
  expect(years).toEqual(expect.arrayContaining([1960, 1992, 2026]));
  expect(years).not.toContain(1982);
});

it('선택한 해의 기사를 보도일 순으로만 묶는다', () => {
  const cards = ['1998-11-10', '1997-12-31', '1998-02-01'].map(dateISO => ({ dateISO }));
  expect(yearCards(cards, 1998)).toEqual({ exact: true, cards: [cards[2], cards[0]] });
  expect(cards[0].dateISO).toBe('1998-11-10');
});
it('빈 연도는 앞뒤 가까운 카드 세 장까지 표시하고 대체 여부를 알린다', () => {
  const cards = ['2009-01-01','2002-01-01','2000-01-01','1999-01-01'].map(dateISO => ({ dateISO }));
  expect(yearCards(cards, 2001)).toEqual({ exact: false, cards: [cards[2], cards[1], cards[3]] });
  expect(yearCards([], 1960)).toEqual({ exact: false, cards: [] });
});
