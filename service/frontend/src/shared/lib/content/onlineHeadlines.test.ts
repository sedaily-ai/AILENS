import { expect, test } from 'vitest';
import { onlineHeadlines } from './onlineHeadlines';

const day = '2027-01-01';
const row = (i: number, category = '경제') => ({
  news_id: String(i), category, title: '경제 뉴스 ' + i, published_at: day + 'T10:00:00+09:00',
  original_link: 'https://www.sedaily.com/article/' + i + '?ref=test',
});
test('당일 서울경제 기사만 고르고 같은 기사와 유사 제목은 한 번만 표시한다', () => {
  expect(onlineHeadlines([row(1), row(1), { ...row(2), title: '[속보] 경제 뉴스 1' },
    { ...row(3), published_at: '2026-12-31T10:00:00+09:00' },
    { ...row(4), original_link: 'https://www.sedaily.com.fake.com/article/4' },
    { ...row(5), original_link: '잘못된 주소' }, row(6, '연예')], day))
    .toEqual([{ title: '경제 뉴스 1', category: '경제', url: 'https://www.sedaily.com/article/1' }]);
});
test('최대 네 건까지 분야를 나눠 채우고 빈 응답에는 지난 지면을 유지한다', () => {
  expect(onlineHeadlines([row(1), row(2), row(3,'산업'), row(4,'국제'), row(5)], day)
    .map(a => a.title)).toEqual([1,3,4,2].map(i => row(i).title));
  expect(onlineHeadlines([],day)).toEqual([]);
});
