import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { NewsFeedTab } from './NewsFeedTab';

vi.mock('./sections/LensPreviewSection', () => ({ LensPreviewSection: () => 'paper' }));
vi.mock('./sections/LatestGridSection', () => ({ LatestGridSection: () => 'latest' }));

it('홈 지면과 대체 목록이 모두 없으면 소개와 복구 안내가 남는다', () => {
  const html = renderToStaticMarkup(createElement(NewsFeedTab, {
    selectedGroup: 'SF', initialLensPosts: [], initialArchiveItems: [], homeIntro: 'intro', topBanner: 'banner',
  }));
  expect(html).toContain('intro');
  expect(html).toContain('banner');
  expect(html).toContain('role="status"');
  expect(html).not.toContain('latest');
});

it('지면 복구 중에도 생활경제를 복구 안내 뒤에 한 번만 표시한다', () => {
  const html = renderToStaticMarkup(createElement(NewsFeedTab, {
    selectedGroup: 'SF', initialLensPosts: [], initialArchiveItems: [], homeIntro: 'intro',
  }));
  expect(html.match(/id="living-title"/g)).toHaveLength(1);
  expect(html.indexOf('role="status"')).toBeLessThan(html.indexOf('id="living-title"'));
  expect(html).toContain('100엔을 바꾸려면?');
  expect(html).toContain('방어 한 마리 최저가는?');
});
