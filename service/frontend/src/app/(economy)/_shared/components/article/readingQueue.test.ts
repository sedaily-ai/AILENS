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
  expect(readingQueue(cards,current,['prev','next'],['드론'])?.id).toBe('드론 운용');
  expect(readingQueue(cards,current,['드론 운용','copy'],['드론'])?.id).toBe('재밍 논쟁');
});

it('관련 없는 최신 글로 채우지 않는다',()=>{
  expect(readingQueue([current,card('same','정치'),card('new')], current, [])).toBeNull();
});

it('세부 분야가 같아도 주제가 겹치지 않으면 생략한다',()=>{
  const same = {...card('same','정치'),subcategory:'총리실'};
  expect(readingQueue([card('other','정치'),same],{...current,subcategory:'총리실'},[])).toBeNull();
});

it('한 주제에서 가장 최근에 발행된 한 편만 연결한다',()=>{
  const cards = [card('드론 최신'),card('드론 과거')];
  expect(readingQueue(cards,current,[],['드론'])?.id).toBe('드론 최신');
  expect(readingQueue(cards,current,['드론 최신'],['드론'])?.id).toBe('드론 과거');
});

it('현재 글밖에 없으면 미리보기를 생략한다',()=>{
  expect(readingQueue([current],current,[])).toBeNull();
});
