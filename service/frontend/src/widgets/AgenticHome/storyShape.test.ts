import { describe, expect, it } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { toStoryCards } from './storyShape';

function lens(id: string, date: string, photo: string | null, formats: Array<'letter' | 'webtoon' | 'video'>): CmsLens {
  return {
    id, editor_id: 'e', headline: `헤드라인 ${id}`, context: ' 배경 ', date, cover_image_url: null, photo_image_url: photo,
    source_url: 'https://www.sedaily.com/article/1', published_at: `${date}T01:00:00Z`, category: '경제',
    lenses: formats.map((f) => ({ format: f, label: f, question: `질문 ${id}`, bullets: ['a', 'b', 'c', 'd'] })),
    is_cms: true,
  };
}

describe('toStoryCards', () => {
  it('최신순이고 사진 있는 기사를 앞에 둔다', () => {
    const cards = toStoryCards([lens('old', '2026-11-01', 'p', ['letter']), lens('nophoto', '2026-12-01', null, ['letter']), lens('new', '2026-11-30', 'p', ['letter'])], 3);
    expect(cards.map((c) => c.id)).toEqual(['new', 'old', 'nophoto']);
  });

  it('핵심 줄은 최대 3개, 레터는 다른 형식에서 뺀다', () => {
    const [c] = toStoryCards([lens('x', '2026-12-01', 'p', ['letter', 'webtoon', 'video'])], 1);
    expect(c.points).toEqual(['질문 x', 'a', 'b']);
    expect(c.stories).toEqual(['webtoon', 'video']);
    expect(c.context).toBe('배경');
  });

  it('n건만 돌려준다', () => {
    expect(toStoryCards([lens('1', '2026-12-01', 'p', []), lens('2', '2026-12-02', 'p', [])], 1)).toHaveLength(1);
  });
});
