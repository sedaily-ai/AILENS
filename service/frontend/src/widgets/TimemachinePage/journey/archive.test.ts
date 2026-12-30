import {expect,test} from 'vitest';
import {buildArchive} from './archive';
import {series} from './memoryCardData';

const cards=Array.from({length:51},(_,i)=>({...series[0].cards[0],id:String(i).padStart(17,'0'),
  title:'시대 '+i,section:'검토',variants:2,dateISO:i===50?'':i<30?'2002-05-31':'1990-12-01'}));
const find=buildArchive([{name:'생활',topic:'',title:'기억',cards}]);
const search=(s='')=>find(new URLSearchParams(s));

test('pagination is stable and retains separate variants',()=>{
  const pages=[search(),search('page=2'),search('page=3')];
  expect(pages.map(p=>p.items.length)).toEqual([24,24,3]);
  expect(new Set(pages.flatMap(p=>p.items.map(c=>c.id))).size).toBe(51);
  expect(search('page=4').items).toHaveLength(0);
});
test('archive filters compose and normalize Korean text',()=>{
  expect(search('topic=생활&year=2002&section=시안&q='+'시대 2'.normalize('NFD')).total).toBe(11);
  expect(search('year=undated').total).toBe(1);
  expect(search('section=검토&year=1990').total).toBe(20);
  expect(search('q=없는문구').total).toBe(0);
  expect(search('focus=1990').items[0].dateISO).toBe('1990-12-01');
});
test('featured reader crosses a page boundary in the chosen year',()=>{
  expect(search('mode=featured&page=2').items).toHaveLength(6);
  expect(search('focus=1987').exact).toBe(false);
});
test('invalid pagination and filters fail closed',()=>{
  for(const q of ['page=0','page=-1','page=1.2','year=all','mode=raw','q='+'a'.repeat(201)])
    expect(()=>search(q)).toThrow(RangeError);
});
