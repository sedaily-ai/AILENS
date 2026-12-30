import {expect,test} from 'vitest';
import {buildArchive} from './archive';
import {series} from './memoryCardData';

const cards=Array.from({length:51},(_,i)=>({...series[0].cards[0],id:String(i).padStart(17,'0'),
  title:'시대 '+i,section:'검토',variants:2,dateISO:i===50?'':i<30?'2002-05-31':'1990-12-01'}));
const find=buildArchive([{name:'생활',topic:'',title:'기억',cards}]);
const search=(s='')=>find(new URLSearchParams(s));

test('pagination is stable and retains separate variants',()=>{
  const pages=[1,2,3,4,5,6].map(n=>search('page='+n));
  expect(pages.map(p=>p.items.length)).toEqual([10,10,10,10,10,1]);
  expect(new Set(pages.flatMap(p=>p.items.map(c=>c.id))).size).toBe(51);
  expect(search('page=7').items).toHaveLength(0);
});
test('archive filters compose and normalize Korean text',()=>{
  expect(search('topic=생활&year=2002&section=시안&q='+'시대 2'.normalize('NFD')).total).toBe(11);
  expect(search('year=undated').total).toBe(1);
  expect(search('section=검토&year=1990').total).toBe(20);
  expect(search('q=없는문구').total).toBe(0);
  const born=search('focus=2002&near=1988');
  expect([born.items[0].dateISO,born.featured[0].dateISO]).toEqual(['1990-12-01','2002-05-31']);
});
test('연도를 고르지 않으면 첫 화면의 해와 상관없이 모든 해를 섞는다',()=>{
  const ids=(s:string)=>search(s).items.map(c=>c.id);
  expect(ids('focus=1990')).toEqual(ids('focus=2002'));
  expect(new Set(search('topic=생활').items.map(c=>c.dateISO.slice(0,4))).size).toBeGreaterThan(1);
  expect(new Set(search('near=1988').items.map(c=>c.dateISO))).toEqual(new Set(['1990-12-01']));
});
test('과자·라면은 먹거리로, 싸이월드·삐삐와 휴대폰은 디지털로, 월드컵 응원은 경기와 응원으로 합친다',()=>{
  const group=(name:string,n:number)=>({name,topic:'',title:'기억',cards:cards.slice(0,n)});
  const merged=buildArchive([group('과자',2),group('라면',3),group('삐삐와 휴대폰',4),group('디지털 생활',5),group('먹거리',6),group('월드컵 응원',7),group('싸이월드',8)]);
  const count=(s:string)=>merged(new URLSearchParams(s)).total;
  expect(merged(new URLSearchParams()).topics).toEqual(['먹거리','디지털','경기와 응원']);
  expect([count('topic=먹거리'),count('topic=디지털'),count('q=과자')]).toEqual([11,17,2]);
  expect(count('topic=먹거리&topic=디지털')).toBe(28);
});
test('신문 지면은 경제라는 이름으로 맨 앞에 둔다',()=>{
  const group=(name:string)=>({name,topic:'',title:'기억',cards:cards.slice(0,2)});
  const named=buildArchive([group('프로야구'),group('먹거리'),group('신문 지면')]);
  expect(named(new URLSearchParams()).topics).toEqual(['경제','프로야구','먹거리']);
  expect(named(new URLSearchParams('topic=경제')).total).toBe(2);
});
test('featured reader crosses a page boundary in the chosen year',()=>{
  expect(search('mode=featured&page=3').items).toHaveLength(10);
  expect(search('focus=1987').exact).toBe(false);
});
test('invalid pagination and filters fail closed',()=>{
  for(const q of ['page=0','page=-1','page=1.2','year=all','mode=raw','near=88','q='+'a'.repeat(201)])
    expect(()=>search(q)).toThrow(RangeError);
});
