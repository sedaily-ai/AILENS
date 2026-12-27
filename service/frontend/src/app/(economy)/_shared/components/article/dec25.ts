import { createHash } from 'node:crypto';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import editions from './dec25.json';

// 12월 25일 웹 특집. 교열한 판본과 다르면 정정된 CMS 본문을 그대로 사용한다.
export function decemberLetter(post: CmsLens | null): CmsLens | null {
  if (post?.date !== '2026-12-25') return post;
  const entry = Object.entries(editions).find(([id]) =>
    post.source_url === `https://www.sedaily.com/article/${id}`
  )?.[1];
  if (!entry) return post;
  const letter = post.lenses.find(item => item.label === '레터');
  const original = letter?.paragraphs;
  if (!original?.at(-2)?.startsWith('◾ 투표')) return post;
  const digest = createHash('sha256').update(JSON.stringify([post.id, post.headline, original])).digest('hex');
  if (digest !== entry.digest) return post;

  // 투표는 기존 응답에 연결되므로 발행 당시의 문항과 선택지를 함께 보존한다.
  const paragraphs = [...entry.paragraphs, ...original.slice(-2)];
  const illustrations = entry.illustrations.map(({index, file, height}) => ({
    text: paragraphs[index], file, height,
  }));
  return {
    ...post,
    lenses: post.lenses.map(item => item === letter ? {
      ...item, paragraphs, illustrations, panels: [], visuals: [], inline_focus: undefined,
    } : item),
  };
}
