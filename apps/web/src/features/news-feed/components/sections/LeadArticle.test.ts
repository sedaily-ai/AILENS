import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { lensPath } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { LeadArticle, formatHref } from './LeadArticle';

it('홈 첫 화면은 읽기로 표시하고 직접 고르기 전에는 상세 링크에 형식을 강제하지 않는다', () => {
  const post: CmsLens = {
    id: 'story', editor_id: 'test', headline: '기사', category: '경제', date: '2027-01-01',
    context: '', cover_image_url: null, source_url: null, is_cms: true,
    lenses: [{ label: '웹툰', format: 'webtoon', bullets: [], question: '' }],
    brief: { summary: '오늘의 소식', body: [], minutes: 2, poll: null, cuts: 1, cut: { url: '/one.png', caption: '' },
      audio: null, video: null, videoThumb: null },
  };
  const html = renderToStaticMarkup(createElement(LeadArticle, { post, title: post.headline }));
  expect(html).toContain('aria-pressed="true" data-format="letter"');
  expect(html).toContain('aria-pressed="false" data-format="webtoon"');
  expect(html).toContain(`href="${lensPath(post)}"`);
  expect(html).toContain('기사 열기');
  expect(html.match(/AI 요약/g)).toHaveLength(1);
  expect(html).not.toContain('?format=');
  expect(formatHref(post, 'letter')).toBe(lensPath(post) + '?format=letter');
  expect(formatHref(post, 'webtoon')).toBe(lensPath(post) + '?format=webtoon');
});
