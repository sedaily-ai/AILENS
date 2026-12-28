import { expect, it } from 'vitest';
import { journey } from './journey';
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
