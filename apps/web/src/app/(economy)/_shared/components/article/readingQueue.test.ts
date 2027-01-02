import { expect, it } from 'vitest';
import type { LensCard } from '@/shared/lib/api/cmsPostsApi';
import { readingList, readingQueue } from './readingQueue';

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

it('주제 일치가 없으면 같은 분야임을 알린다',()=>{
  expect(readingQueue([current,card('same','정치'),card('new')], current, [])?.label).toBe('같은 분야');
});

it('같은 분야에서는 세부 분류가 일치하는 글을 우선한다',()=>{
  const same = {...card('same','정치'),subcategory:'총리실'};
  expect(readingQueue([card('other','정치'),same],{...current,subcategory:'총리실'},[])?.id).toBe('same');
});

it('한 주제에서 가장 최근에 발행된 한 편만 연결한다',()=>{
  const cards = [card('드론 최신'),card('드론 과거')];
  expect(readingQueue(cards,current,[],['드론'])?.id).toBe('드론 최신');
  expect(readingQueue(cards,current,['드론 최신'],['드론'])?.id).toBe('드론 과거');
});

it('현재 글밖에 없으면 미리보기를 생략한다',()=>{
  expect(readingQueue([current],current,[])).toBeNull();
});

it('제목에 같은 소재가 있으면 다른 분야여도 우선하며 읽은 기사는 제외한다',()=>{
  const lens = {...current,headline:'삼성전자 패키징'};
  const cards = [card('old','산업','삼성전자 실적'),card('other','정치'),card('next','산업','패키징 공장')];
  expect(readingQueue(cards,lens,['old'])?.id).toBe('next');
  expect(readingQueue([card('different')],lens,[])).toBeNull();
});

it('부사만 같은 글을 주제 일치로 오인하지 않는다', () => {
  const post = {...current,headline:'전월세 오히려 늘어'};
  const cards = [card('debt','금융','총부채는 오히려 늘었다'), card('rent','부동산','전월세 시장 어려워')];
  expect(readingQueue(cards,post,[])?.label).toBe('전월세');
  expect(readingQueue(cards,post,['rent'])).toBeNull();
});

it('제목 공통어 개수가 같을 때 같은 분야를 우선하고 동점이면 최신순을 지킨다', () => {
  const post = {...current,headline:'내년 성장률 전망',category:'경제'};
  const cards = [card('other','산업','기업 성장률 둔화'),card('new','경제','성장률 전망치'),card('old','경제','성장률 하락')];
  expect(readingQueue(cards,post,[])?.id).toBe('new');
});

it('이미 읽은 기사와 제목이 같은 다른 주소도 제외한다', () => {
  const cards = [card('copy','산업','드론 수출'),card('seen','산업','드론 수출'),card('further','정치','재밍 논쟁')];
  expect(readingQueue(cards,current,['seen'],['드론'])?.id).toBe('further');
});

it('기간 뒤에 붙은 조사보다 실제 메모리 주제를 우선한다', () => {
  const post = {...current,headline:'메모리 LTA 5년서 7년으로 늘어',category:'산업'};
  const cards = [card('growth','산업','성장률 목표 5년으로'),card('chip','산업','메모리 공급 계약')];
  expect(readingQueue(cards,post,[])?.label).toBe('메모리');
  expect(readingQueue(cards,post,['chip'])?.label).toBe('같은 분야');
});

it('목록은 가까운 글부터 겹치지 않게 채우고, 모자라면 있는 만큼만 준다', () => {
  const cards = [current,card('same','정치'),card('재밍 논쟁'),card('copy','경제','재밍 논쟁'),card('드론 운용'),card('무관')];
  expect(readingList(cards,current,[],['드론']).map(c => c.id)).toEqual(['드론 운용','재밍 논쟁','same']);
  expect(readingList(cards,current,[],['드론'],1)).toHaveLength(1);
});

it('전월세 기사에 엇갈린 하나로 정치 기사를 연결하지 않는다', () => {
  const post = { ...current, headline: '엇갈린 전월세 전망', category: '부동산' };
  const cards = [card('p','정치','엇갈린 여야 반응'), card('s','부동산','서울 분양 일정')];
  expect(readingQueue(cards, post, [], ['엇갈린'])).toMatchObject({id:'s', label:'같은 분야'});
  expect(readingQueue(cards, post, ['s'])).toBeNull();
  expect(readingQueue([card('p','정치','전월세 정책 공방')], post, [])).toBeNull();
  expect(readingQueue([card('s','부동산','전월세는 하락')], post, [])?.label).toBe('전월세');
});
