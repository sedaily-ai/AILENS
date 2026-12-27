import { lensPath } from '@ailens/domain';
import type { CmsLens } from '../api/cmsPostTypes';

export const originalYen = {
  articleId: '20093161',
  slug: '2026-09-20-금리-올리고도-엔저-연휴-때-엔화-매수하나',
} as const;

export function yenChoice(article: string, slug: string, choice?: string) {
  if (article === originalYen.articleId || slug === originalYen.slug) {
    return article === originalYen.articleId && slug === originalYen.slug &&
      (choice === undefined || choice === 'fx-jpy');
  }
  return choice === 'fx-jpy';
}

type Published = Pick<CmsLens,'id'|'date'|'headline'|'source_url'|'category'|'my_lens_card'>;

// 공개 CMS 목록에서 기사 주소와 표시용 제목만 전달한다. 환율과 원인 기사 판정은 포함하지 않는다.
export function yenLetters(posts: Published[], today: string) {
  const letters = [];
  const seen = new Set<string>();
  for (const post of [...posts].sort((a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))) {
    const article = post.source_url?.match(/^https:\/\/www\.sedaily\.com\/article\/(\d{8})$/)?.[1];
    const slug = post.id.normalize('NFC');
    const title = post.headline.trim();
    if (!article || !yenChoice(article, slug, post.my_lens_card) || !title || title.length > 200 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(post.date) || post.date > today ||
        !slug.startsWith(post.date + '-') || !/^[가-힣A-Za-z0-9-]+$/.test(slug) ||
        seen.has(article) || seen.has(slug)) continue;
    const path = decodeURIComponent(lensPath({...post, id:slug}));
    letters.push({article, path, title});
    seen.add(article);
    seen.add(slug);
  }
  return {contract:'yen-letters.v1', letters};
}
