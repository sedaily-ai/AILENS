import { expect, it } from 'vitest';
import { journey, yearCards } from './journey';
import { sources } from '@/features/news-feed/components/memory/data/dialStories';

const counts = Object.fromEntries(Array.from({length:37},(_,i)=>[1990+i,1]));
it('출생연도와 최근 연도를 중복 없이 보여준다',()=>{
  expect(journey(counts,1995).years).toEqual([1995,2002,2008,2014,2020,2025,2026]);
  expect(journey(counts,2026).years).toEqual([2026]);
});
it('지면이 없어도 카드가 있으면 그해를 선택할 수 있다',()=>{
  expect(journey(counts,1992).years[0]).toBe(1992);
  expect(journey(counts,1982).years[0]).toBe(1989);
});
it('모든 출생연도에서 자료가 있는 시점만 연결한다',()=>{
  for(let y=1960;y<=2026;y++){
    const {years}=journey(counts,y);
    expect(years.length).toBeGreaterThan(0);
    expect(years.every(v=>v>=y && v<=2026 && (counts[v] || sources.has(v)))).toBe(true);
  }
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
