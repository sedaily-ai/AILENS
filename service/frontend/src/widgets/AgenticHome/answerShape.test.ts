import { describe, expect, it } from 'vitest';
import { buildExtractiveAnswer } from './answerShape';
import type { StoryCard } from './storyShape';

const stories: StoryCard[] = [
  {
    id: 'a', href: '/economy/2026/12/01/a', headline: '반도체 수출이 늘었다', context: 'HBM 수요', date: '2026-12-01',
    category: '산업', photo: null, sourceUrl: 'https://www.sedaily.com/article/1', points: ['왜 수출이 늘었을까요?', 'HBM 수요가 늘었다.', '수출은 10% 증가했다.'], stories: [],
  },
  {
    id: 'b', href: '/finance/2026/12/01/b', headline: '은행 금리가 바뀐다', context: '', date: '2026-12-01',
    category: '금융', photo: null, sourceUrl: null, points: [], stories: [],
  },
];

describe('buildExtractiveAnswer', () => {
  it('관련 질문은 기사 핵심 줄을 출처 ID와 함께 쓴다', () => {
    const a = buildExtractiveAnswer(stories, false, '2026-12-01T00:00:00Z');
    expect(a.mode).toBe('extractive');
    expect(a.facts).toEqual([
      { text: 'HBM 수요가 늘었다.', citationId: 'S1' },
      { text: '은행 금리가 바뀐다', citationId: 'S2' },
    ]);
    expect(a.citations[0]).toMatchObject({ id: 'S1', href: stories[0].href, sourceUrl: stories[0].sourceUrl });
    expect(a.asOf).toBe('2026-12-01T00:00:00Z');
  });

  it('오늘 브리핑은 제목만 써서 해석을 만들지 않는다', () => {
    const a = buildExtractiveAnswer(stories, true);
    expect(a.facts.map((f) => f.text)).toEqual(stories.map((s) => s.headline));
    expect(a.summary).toContain('2건');
  });

  it('근거가 없으면 사실과 출처를 만들지 않는다', () => {
    const a = buildExtractiveAnswer([], false);
    expect(a.facts).toEqual([]);
    expect(a.citations).toEqual([]);
    expect(a.summary).toContain('찾지 못했어요');
  });
});
