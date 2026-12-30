import {expect,test} from 'vitest';
import {series,cardImage} from './memoryCardData';
import {withPreview} from './preview';

test('draft cards keep private URLs and skip duplicate references',()=>{
  const row={ref:'a'.repeat(64),id:'1'.repeat(17),topic:'게임기',title:'게임기',dateISO:'1990-02-16',text:'본문',alt:'설명'};
  const result=withPreview(series,[row,row,{...row,id:series[0].cards[0].id},{...row,ref:'../',id:'2'.repeat(17)}]);
  expect(result.length).toBe(series.length+1);
  expect(result.at(-1)?.cards).toHaveLength(1);
  expect(cardImage(result.at(-1)!.cards[0])).toBe('/api/memory-preview?ref='+row.ref);
  expect(withPreview(series,null)).toBe(series);
});

test('preserves variants, undated boards and pages, merging only matching bundled files',()=>{
  const base=series[0].cards[0];
  const rows=['a','b','c','d'].map(letter=>({...base,ref:letter.repeat(64),topic:'생활'}));
  const cards=withPreview(series,[{...rows[0],bundle:base.image},rows[1],{...rows[2],id:''},{...rows[3],id:'',dateISO:''}]).flatMap(g=>g.cards);
  expect(cards.filter(c=>c.ref)).toHaveLength(4);
  expect(cards.filter(c=>c.id===base.id)).toHaveLength(2);
  expect(cards.filter(c=>!c.dateISO)).toHaveLength(1);
  expect(base.ref).toBeUndefined();
});
