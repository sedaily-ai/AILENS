'use server';

import { fetchLensCards, loadArticle, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { decemberLetter } from './dec25';
import { letterTopics } from './letterFeatures';
import { readingQueue } from './readingQueue';

// 공개 목록에 있는 글만 조회하고 릴레이에 불필요한 대본과 미디어는 보내지 않는다.
export async function loadRelay(id: string, seen: string[]) {
  if (typeof id !== 'string' || !Array.isArray(seen) || seen.length > 1500 || seen.some(key => typeof key !== 'string')) return null;
  const cards = await fetchLensCards();
  if (!cards.some(card => card.id === id)) return null;
  const post = decemberLetter(await loadArticle(id));
  const item = post?.lenses.find(l => l.format === 'letter' || l.label === '레터');
  if (!post || post.id !== id || !item || !(item.paragraphs?.length || item.bullets.length)) return null;
  const toon = post.lenses.find(l => l.format === 'webtoon' || l.label === '웹툰');
  const lens: CmsLens = {
    id, is_cms:post.is_cms, headline:post.headline, date:post.date, source_url:post.source_url,
    editor_id:'', context:'', cover_image_url:null,
    lenses:[{label:item.label, question:item.question, bullets:item.bullets, paragraphs:item.paragraphs, keywords:item.keywords,
      illustrations:item.illustrations, panels:item.panels, visuals:item.visuals, inline_focus:item.inline_focus}],
  };
  if (toon?.images?.length) {
    lens.lenses.push({label:'웹툰',format:'webtoon',question:'',bullets:[],images:toon.images});
  }
  const next = readingQueue(cards, post, seen, letterTopics(post));
  return {lens,next};
}
