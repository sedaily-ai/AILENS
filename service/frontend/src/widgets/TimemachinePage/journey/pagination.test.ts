import {test,expect} from 'vitest';
import {pageNumbers,swipe,thumbnail} from './pagination';
test('page windows include boundaries and current page without duplicates',()=>{
  expect(pageNumbers(0,386)).toEqual([0,1,2,3,4,385]);
  expect(pageNumbers(200,386)).toEqual([0,198,199,200,201,202,385]);
  expect(pageNumbers(385,386)).toEqual([0,381,382,383,384,385]);
  expect(pageNumbers(1,2)).toEqual([0,1]);
  expect(pageNumbers(0,0)).toEqual([]);
});
test('ignore taps, diagonals and vertical scroll',()=>{
  expect([swipe(10,0),swipe(-80,70),swipe(12,100),swipe(75,10),swipe(-80,3)]).toEqual([0,0,0,-1,1]);
});
test('private cards stay out of the public image optimizer',()=>{
  expect(thumbnail('/api/memory-preview?ref=abc')).toBe('/api/memory-preview?ref=abc&thumb=1');
  expect(thumbnail('/timemachine/cards/1992.webp')).toContain('w=480');
});

test('외부 지면 CDN 이미지는 웹 서버 내부 경로로 읽지 않는다',()=>{
  const path='/timemachine-newspaper/cards/editions/abc.webp';
  expect(new URL(thumbnail(path),'http://localhost').searchParams.get('url')).toBe('https://ailens.sedaily.ai'+path);
});
