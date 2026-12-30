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

test('내장 기사와 같은 기사 번호 및 같은 파일은 주제가 달라도 중복 표시하지 않는다', () => {
  const row = { topic:'새 주제', file:'b'.repeat(32)+'.webp', id:'2'.repeat(17),
    dateISO:'1999-01-02', title:'제목', text:'본문', alt:'설명' };
  const groups = withPublished([
    {...row, id:series[0].cards[0].id}, row,
    {...row, file:'c'.repeat(32)+'.webp', topic:'다른 시안'},
    {...row, id:'3'.repeat(17), topic:'파일 복사'},
  ]);
  expect(groups).toHaveLength(series.length + 1);
  expect(groups.at(-1)?.cards).toHaveLength(1);
});

import {withEditions} from './published';
test('공개 재구성 자료에 승인 카드 중복과 비공개 필드를 섞지 않는다',()=>{
  const row={file:'a'.repeat(40)+'.webp',title:'기사',topic:'교통',id:'3'.repeat(17),dateISO:'1992-12-01',key:'private'};
  const groups=withEditions(series,[{...row,id:series[0].cards[0].id},row,row,{...row,id:'',file:'../x'},
    {...row,id:'',file:'b'.repeat(40)+'.webp'}]);
  const cards=groups.slice(series.length).flatMap(g=>g.cards);
  expect(cards).toHaveLength(2);
  expect(cardImage(cards[0])).toBe(directory+'editions/'+row.file);
  expect(cards[0]).not.toHaveProperty('key');
  expect(cards[1].id).toBe('');
});
