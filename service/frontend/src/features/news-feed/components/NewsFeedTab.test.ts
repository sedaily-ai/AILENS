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
  expect(html).toContain('일본 여행');
  expect(html).toContain('포항 방어');
});

it('지면이 있을 때 MY LENS 카드 두 장을 지면 위에 서버 렌더링한다', () => {
  const html = renderToStaticMarkup(createElement(NewsFeedTab, {
    selectedGroup: 'SF', initialArchiveItems: [{} as never], topBanner:'banner',
  }));
  expect(html.indexOf('id="living-title"')).toBeLessThan(html.indexOf('latest'));
  expect(html).toContain('/mylens?topic=fx');
  expect(html).toContain('/mylens/yellowtail');
  expect(html).not.toContain('준비 중');
});
