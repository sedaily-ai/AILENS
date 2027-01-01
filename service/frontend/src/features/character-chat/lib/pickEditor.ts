import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { displayHeadline } from '@ailens/domain';
import type { ChatStory } from '../types';
import { OPEN_IDS, isOpen } from './editorScript';

// 사안에 맞는 메인 에디터 — 분야로 정하는 임시 규칙(편집팀 확정 전). 대표 4명 + 확장 4명.
const BY_CATEGORY: Record<string, string[]> = {
  시그널: ['junseo', 'mincheol'], 금융: ['junseo', 'siu'], 증권: ['junseo', 'mincheol'], 경제: ['mincheol', 'siu'], 산업: ['jihoon', 'mincheol'],
  정치: ['seoyeon', 'haeun'], 사회: ['haeun', 'soyul'], 국제: ['yerin', 'seoyeon'], 부동산: ['siu', 'junseo'], 문화: ['soyul', 'haeun'],
};
/** 같은 분야 안에서도 에디터가 돌아가며 맡도록 순번(n)으로 후보를 고른다. */
export const editorForCategory = (c?: string | null, n = 0): string => {
  const l = (BY_CATEGORY[c ?? ''] ?? ['mincheol', 'soyul']).filter(isOpen);
  return l.length ? l[n % l.length] : OPEN_IDS[n % OPEN_IDS.length];
};

/** extra: 앞의 limit건에 들지 않아도 꼭 실을 글(에디터가 고른 문장의 기사). */
export function toStories(posts: CmsLens[], limit = 8, extra: string[] = []): ChatStory[] {
  const dated = posts.filter((p) => p.paper_section);
  const day = dated[0]?.date;
  const first = dated.filter((p) => p.date === day).slice(0, limit);
  const more = posts.filter((p) => extra.includes(p.id) && !first.includes(p));
  return [...first, ...more].map((p, n) => ({
    id: p.id,
    headline: displayHeadline(p.headline).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim(),
    deck: String(p.context ?? '').split(/\n+/).map((t) => t.replace(/^[\s■□▪▫●○·•▶▷\-–—]+/, '').trim()).filter(Boolean)[0] ?? '',
    category: p.category ?? '',
    photo: p.photo_image_url ?? p.cover_image_url ?? null,
    bullets: (p.lenses ?? []).filter((f) => f.label === '레터' || f.label === '웹툰').flatMap((f) => f.bullets ?? []).map((b) => b.replace(/^서울경제(?:신문)?에 따르면\s*/, '').trim()).filter(Boolean).slice(0, 12),
    mainEditor: editorForCategory(p.category, n),
    date: p.date,
    hasAudio: p.lenses?.some(item => item.format === 'podcast' || item.label === '팟캐스트') ?? false,
  }));
}
