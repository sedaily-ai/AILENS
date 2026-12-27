import { expect, it } from 'vitest';
import { yenPlacement } from './yenPlacement';

const article = { id: '2026-09-20-금리-올리고도-엔저-연휴-때-엔화-매수하나', source_url: 'https://www.sedaily.com/article/20093161' };
const blocks = Array.from({length:7}, (_,i) => ({ type: i ? 'p' : 'lead',
  text: i === 3 ? '19일 새벽 156엔대로의 하락이 그 사례입니다.' : '가'.repeat(22) }));
it('4번째 문단 다음에만 삽입', () => expect(yenPlacement(article, blocks)).toBe(4));
it('다른 레터나 출처에 삽입하지 않음', () => {
  expect(yenPlacement({...article,id:'다른-레터'},blocks)).toBeNull();
  expect(yenPlacement({...article,source_url:null},blocks)).toBeNull();
});
it('앵커 문구 소실이나 본문 비율 변경 시 생략', () => {
  expect(yenPlacement(article,blocks.slice(1))).toBeNull();
  expect(yenPlacement(article,blocks.slice(0,5))).toBeNull();
  expect(yenPlacement(article,[...blocks,...blocks])).toBeNull();
});
