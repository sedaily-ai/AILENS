import { expect, it } from 'vitest';
import type { LensCard } from '@/shared/lib/api/cmsPostsApi';
import { readingQueue } from './readingQueue';

function card(id: string, category = '경제', headline = id): LensCard {
  return { id, category, headline, date:'2026-12-22', context:'', cover_image_url:null };
}
const current = {...card('current', '정치'), lenses: [{
  label:'레터', question:'', bullets:[], keywords:[{term:'재밍',explain:'전파 교란'}],
}]};

it('현재 글, 이전·다음, 중복 제목을 빼고 같은 분류보다 주제와 용어를 우선한다', () => {
  const cards = [current,card('prev'),card('next'),card('same','정치'),card('재밍 논쟁'),
    card('드론 운용','사회'),card('copy','경제','드론 운용'),card('latest')];
  const {related,latest} = readingQueue(cards,current,['prev','next'],['드론']);
  expect(related.map(c=>c.id)).toEqual(['드론 운용','재밍 논쟁','same']);
  expect(latest.map(c=>c.id)).toEqual(['latest']);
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
