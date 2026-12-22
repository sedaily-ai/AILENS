import { expect, it } from 'vitest';
import type { LensCard } from '@/shared/lib/api/cmsPostsApi';
import { readingQueue } from './readingQueue';

function card(id: string, category = '경제', headline = id): LensCard {
  return { id, category, headline, date:'2026-12-22', context:'', cover_image_url:null };
}
const current = {...card('current', '정치'), lenses: [{
  label:'레터', question:'', bullets:[], keywords:[{term:'재밍',explain:'전파 교란'}],
}]};

it('현재 글, 읽은 글, 중복 제목을 빼고 실제 주제와 용어가 겹치는 글만 추천한다', () => {
  const cards = [current,card('prev'),card('next'),card('same','정치'),card('재밍 논쟁'),
    card('드론 운용','사회'),card('copy','경제','드론 운용'),card('latest')];
  const {related,latest} = readingQueue(cards,current,['prev','next'],['드론']);
  expect(related.map(c=>c.id)).toEqual(['드론 운용','재밍 논쟁']);
  expect(latest.map(c=>c.id)).toEqual(['same','latest']);
});

it('분야가 편중돼도 최신순을 유지하고 다른 분야를 제공한다', () => {
  const cards = Array.from({length:50},(_,i)=>card(String(i),i<25?'증시':'산업'));
  const {latest,related} = readingQueue(cards,current,[]);
  expect(related).toEqual([]);
  expect(latest.slice(0,12).map(c=>c.id)).toEqual(cards.slice(0,12).map(c=>c.id));
  expect(latest.filter(c=>c.category==='산업')).toHaveLength(4);
  expect(latest[0].category).toBe('시그널');
  expect(latest[0].photo).toBeNull();
});

it('같은 글 외에 후보가 없으면 빈 목록을 준다',()=>{
  expect(readingQueue([current],current,[])).toEqual({related:[], latest:[]});
});

it('주제 일치가 없으면 세부 분야까지만 허용한다',()=>{
  const same = {...card('same','정치'),subcategory:'총리실'};
  const {related} = readingQueue([card('other','정치'),same],{...current,subcategory:'총리실'},[]);
  expect(related.map(c=>c.id)).toEqual(['same']);
});

it('발행 순서상 바로 옆 기사라도 주제가 맞으면 추천한다',()=>{
  const {related} = readingQueue([card('드론 기사','정치'),current,card('other','정치')],current,[],['드론']);
  expect(related.map(c=>c.id)).toEqual(['드론 기사']);
});
