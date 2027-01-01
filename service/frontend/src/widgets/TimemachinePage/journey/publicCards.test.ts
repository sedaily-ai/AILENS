import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { sceneImage, sources } from '@/features/news-feed/components/memory/data/dialStories';
import { cardAlt, cardImage, cardKey, cardPath, series } from './memoryCardData';
import { cardSitemap, publicIndex } from './publicCards';
import { withEditions } from './published';

test('카드 공유 주소와 이미지 사이트맵이 같은 공개 자료를 사용한다', () => {
  const edition = { file: 'a'.repeat(40) + '.webp', id: '', title: '그날의 기록', topic: '신문', dateISO: '1960-08-01' };
  const groups = withEditions(series, [edition, edition]);
  const first = groups[0].cards[0];
  const index = publicIndex([...groups, { cards: [
    first, { ...first, ref: 'draft', image: '1234' },
    { ...first, image: '/api/memory-preview?ref=internal' },
  ] }]);
  const xml = cardSitemap(index);
  expect(index.byKey.size).toBe(series.flatMap(g => g.cards).length + 1);
  expect(xml).not.toMatch(/draft|internal|memory-preview|<lastmod>/);
  for (const card of index.byKey.values()) {
    expect(xml).toContain(cardPath(card) + '</loc>');
    expect(xml).toContain(cardImage(card) + '</image:loc>');
    expect(cardAlt(card)).toBeTruthy();
    expect(index.byKey.get(cardKey(card))).toBe(card);
  }
  expect(cardAlt(index.byKey.get('a'.repeat(40))!)).toContain('AI 삽화');
});

test('연도별 시대 풍경은 출처가 있고 실제 파일이 있는 그림만 노출한다', () => {
  for (const [year, scene] of sources) {
    expect(scene.date.slice(0, 4)).toBe(String(year));
    expect(existsSync('public' + sceneImage(year).split('?')[0])).toBe(true);
  }
});
