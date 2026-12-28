import { expect, test } from 'vitest';
import { withPublished, directory } from './published';
import { series, cardImage } from './memoryCardData';

test('approved cards extend the archive without changing the fallback',()=>{
  const row = {topic:'DMB', file:'a'.repeat(32)+'.webp', id:'1'.repeat(17), dateISO:'2004-04-26', title:'제목', text:'본문', alt:'설명'};
  const next = withPublished([row,{...row,file:'../private.webp'},null]);
  expect(next.length).toBe(series.length+1);
  expect(next.at(-1)?.cards).toHaveLength(1);
  expect(cardImage(next.at(-1)!.cards[0])).toBe(directory+row.file);
  expect(withPublished(null)).toBe(series);
});
