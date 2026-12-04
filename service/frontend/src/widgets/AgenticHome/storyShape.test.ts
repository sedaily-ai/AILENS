import { describe, expect, it } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { rankStories, toStoryCards } from './storyShape';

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

describe('rankStories', () => {
  const posts = [
    { ...lens('chip', '2026-12-01', 'p', ['letter']), headline: '반도체 수출이 늘었다', context: 'HBM 수요가 늘었다' },
    { ...lens('house', '2026-11-30', 'p', ['letter']), headline: '한강변 재건축 속도', context: '서울 아파트 정비사업' },
  ];

  it('질문과 겹치는 기사를 앞에 둔다', () => {
    const { stories, isLatest } = rankStories(posts, '요즘 반도체 수출은 왜 늘었어?');
    expect(isLatest).toBe(false);
    expect(stories[0].id).toBe('chip');
  });

  it('오늘을 묻거나 겹치는 단어가 없으면 최신 기사', () => {
    expect(rankStories(posts, '오늘 꼭 알아야 할 뉴스 3가지만 알려줘').isLatest).toBe(true);
    expect(rankStories(posts, '??').isLatest).toBe(true);
  });

  it('고른 에디터의 분야를 같은 조건에서 앞에 둔다', () => {
    const a = { ...lens('a', '2026-12-02', 'p', ['letter']), headline: '금리 소식', category: '사회' };
    const b = { ...lens('b', '2026-12-01', 'p', ['letter']), headline: '금리 소식', category: '금융' };
    expect(rankStories([a, b], '금리 소식', 2, []).stories[0].id).toBe('a');
    expect(rankStories([a, b], '금리 소식', 2, ['금융']).stories[0].id).toBe('b');
  });

  it('분야가 있는 오늘 질문은 그 분야 최신만 돌려준다', () => {
    const a = { ...lens('signal', '2026-12-02', 'p', ['letter']), headline: '증시 반등', category: '시그널' };
    const b = { ...lens('house', '2026-12-01', 'p', ['letter']), headline: '재건축 속도', category: '부동산' };
    const r = rankStories([a, b], '오늘 부동산 뉴스만 세 줄로');
    expect(r.isLatest).toBe(true);
    expect(r.stories.map((s) => s.id)).toEqual(['house']);
  });

  it('오늘과 주제어가 같이 있으면 전체 최신으로 덮지 않는다', () => {
    const a = { ...lens('latest', '2026-12-02', 'p', ['letter']), headline: '은행 소식', category: '금융' };
    const b = { ...lens('chip', '2026-12-01', 'p', ['letter']), headline: '반도체 생산 증가', category: '산업' };
    expect(rankStories([a, b], '반도체 업계에서 일하면 오늘 뭘 봐야 해').stories[0].id).toBe('chip');
  });

  it('어제와 월일 질문은 그 날짜 기사만 찾는다', () => {
    const latest = lens('latest', '2026-12-01', 'p', ['letter']);
    const yesterday = { ...lens('yesterday', '2026-11-30', 'p', ['letter']), category: '부동산' };
    const older = { ...lens('older', '2026-11-29', 'p', ['letter']), category: '부동산' };
    expect(rankStories([latest, yesterday, older], '어제 중요한 뉴스 세 개').stories.map((s) => s.id)).toEqual(['yesterday']);
    expect(rankStories([latest, yesterday, older], '11월 29일 부동산 소식만').stories.map((s) => s.id)).toEqual(['older']);
  });

  it('과거 기준일 뒤의 기사를 섞지 않는다', () => {
    const before = lens('before', '2026-11-01', 'p', ['letter']);
    const future = lens('future', '2026-12-01', 'p', ['letter']);
    const r = rankStories([future, before], '2026년 11월 1일 기준으로 알려줘');
    expect(r.stories.map((s) => s.id)).toEqual(['before']);
  });

  it('겹치는 기사가 하나도 없으면 빈 목록(지어내지 않는다)', () => {
    expect(rankStories(posts, '축구 결과 알려줘')).toEqual({ stories: [], isLatest: false });
  });
});
