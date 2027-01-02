import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { lensPerspectiveFor } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { webtoonVariant } from '@/shared/lib/tracking/webtoonVariant';
import { WebtoonCutGallery } from '@/shared/ui/media/WebtoonCutGallery';
import { formatAmount } from './lensSamples';

vi.mock('next/image', () => ({
  default: ({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) =>
    createElement('img', { src, alt, width, height }),
}));

it.each([1, 8])('이미지 %i개에서 탭, 실제 갤러리, 분석 유형을 맞춘다', count => {
  const images = Array.from({ length: count }, (_, i) => ({ url: '/news-' + i + '.png', caption: '설명 ' + i }));
  const item = { label: '웹툰', format: 'webtoon' as const, images, question: '핵심', bullets: [] };
  const lens: CmsLens = {
    id: 'sample', editor_id: 'test', headline: '제목', context: '본문', date: '2026-12-30',
    cover_image_url: null, source_url: null, lenses: [item], is_cms: true,
  };
  expect(lensPerspectiveFor(item, 0).short).toBe(count === 1 ? '인포그래픽' : '웹툰');
  expect(formatAmount(lens, 0, undefined).text).toBe(count === 1 ? '1장' : '8컷');
  expect(webtoonVariant(images)).toBe(count === 1 ? 'card' : 'v1');
  const html = renderToStaticMarkup(createElement(WebtoonCutGallery, { cuts: images }));
  expect(html.match(/<figure /g)).toHaveLength(count);
  expect(html).toContain('alt="설명 0"');
  if (count === 1) expect(html).toContain('width="1024" height="1280"');
});
