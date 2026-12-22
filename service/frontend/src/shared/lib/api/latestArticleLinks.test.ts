import { expect, it } from 'vitest';
import { latestArticleLinks } from './todayLettersApi';
import type { LensCard } from './cmsPostsApi';

it('본문 없는 카드의 최신 100건에서 분류가 있는 링크를 순서대로 최대 10건만 만든다', () => {
  const cards: LensCard[] = Array.from({ length: 101 }, (_, i) => ({
    id: String(i), category: i ? '증시' : null, date: '2026-12-22',
    headline: '제목', context: '', cover_image_url: null,
  }));
  const links = latestArticleLinks(cards);
  expect(links).toHaveLength(10);
  expect(links[0]).toEqual({ letterId: '1', title: '제목', href: '/markets/2026/12/22/1', dateLabel: '12월 22일 화요일' });
  expect(links[9].letterId).toBe('10');
  expect(latestArticleLinks(cards.map((c, i) => ({ ...c, category: i < 100 ? null : '증시' })))).toEqual([]);
});
