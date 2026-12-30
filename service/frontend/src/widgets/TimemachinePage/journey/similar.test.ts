import { expect, test } from 'vitest';
import { buildArchive } from './archive';
import { cardFileName } from './cardFile';
import { cardKey } from './memoryCardData';
import { similarStories } from './similarStory';

const card = (id: string, dateISO: string, title: string, subject: string) => ({ id, dateISO, title, subject, text: '', alt: '' });
const cards = [
  card('a', '2010-01-02', '신라면 가격 730원', '라면'), card('b', '2010-05-02', '신라면 봉지가 커졌다', '라면'),
  card('c', '2010-06-02', '신라면 해외 매장', '라면'), card('d', '2010-07-02', '신라면 컵 신제품', '라면'),
  card('e', '2011-01-02', '신라면 가격 또 올라', '라면'), card('f', '2010-03-02', '지하철 막차 연장', '교통'),
  ...Array.from({ length: 200 }, (_, i) => card('x' + i, '1999-01-01', `소식${String.fromCharCode(0xac00 + i)}`, '기사')),
];
const { related } = buildArchive([{ name: '생활', topic: '', title: '', cards }]);

test('같은 해의 비슷한 카드만 두 장까지, 자기 자신은 빼고 보여 준다', () => {
  const ids = related('a')!.items.map(item => item.id);
  expect(ids).toHaveLength(2);
  expect(ids.every(id => ['b', 'c', 'd'].includes(id))).toBe(true);
});
test('같은 해에 없으면 다른 해, 그것도 없으면 같은 주제로 채워 자리를 비우지 않는다', () => {
  expect(related('a')!.match).toBe('year');
  expect(related('e')).toMatchObject({ match: 'similar', items: [{ id: 'd' }, { id: 'c' }] });
  expect(related('f')).toMatchObject({ match: 'related' });
  expect(related('f')!.items).toHaveLength(2);
  expect(related('x1')!.items).toHaveLength(2);
  expect(related('none')).toBeNull();
});
test('새 주제·새 소재·날짜 없는 카드를 올려도 카드와 이야기가 채워진다', () => {
  const fresh = [card('n1', '2027-03-01', '처음 보는 소재', '새로운 말'), card('n2', '', '???', '')];
  const added = buildArchive([{ name: '생활', topic: '', title: '', cards }, { name: '새 주제', topic: '', title: '', cards: fresh }]);
  for (const item of fresh) {
    const found = added.related(item.id)!;
    expect(found.items).toHaveLength(2);
    expect(similarStories(found.card, found.topic).stories).toHaveLength(2);
  }
});
test('같은 분야의 이야기가 먼저이고, 없으면 관련된 글로 채운다', () => {
  const pick = (title: string, subject = '', topic = '', dateISO = '2010-01-01') => similarStories({ title, subject, dateISO }, topic);
  const topics = (...args: Parameters<typeof pick>) => [...new Set(pick(...args).stories.map(story => story.topic))];
  expect(topics('부산, 월드컵 앞두고 길과 체험관 손본다', '부산 지하철')).toEqual(['cur-busan']);
  expect(topics('컵 신제품', '라면')).toEqual(['cur-ramen']);
  expect(pick('컵 신제품', '라면').storyMatch).toBe('similar');
  expect(topics('월드컵 앞 피자 혜택', '피자', '먹거리').every(id => ['cur-snack', 'cur-ramen'].includes(id))).toBe(true);
  const soccer = pick('박지성 평점 7점', '박지성', '일상과 문화');
  expect(soccer.storyMatch).toBe('related');
  expect(soccer.stories[0].title).toContain('축구표');
  expect(pick('하루 39조 원 거래', '증시', '경제').stories.map(story => story.title).join()).toContain('증시');
  // 같은 분야라도 카드 시기에 따라 다른 글이 나온다.
  expect(pick('컵 신제품', '라면', '', '2010-01-01').stories[0].href).not.toBe(pick('컵 신제품', '라면', '', '2025-01-01').stories[0].href);
});
test('공유 이름과 저장 파일 이름', () => {
  expect(cardKey({ id: '1', image: '/timemachine-newspaper/cards/editions/ab12.webp' })).toBe('ab12');
  expect(cardKey({ id: '20020320' })).toBe('20020320');
  expect(cardFileName({ title: '껌값, 왜 "올랐나"?', dateISO: '2002-03-20' })).toBe('서울경제_2002-03-20_껌값, 왜 올랐나.jpg');
});
