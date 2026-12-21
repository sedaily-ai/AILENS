import { describe, expect, it } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { pickLenses } from './paperLenses';

const lens = (id: string, headline: string, context = '', category = ''): CmsLens => ({ id, headline, context, category } as unknown as CmsLens);

describe('pickLenses', () => {
  const pool = [
    lens('a', '코스피 3% 급등…외국인 2조원 순매수', '', '증권'),
    lens('b', '청년 일자리 줄고 가족 돌봄 부담 커졌다', '', '사회'),
    lens('c', '다음 달부터 수수료 면제 시행…신청 방법은', '', '금융'),
    lens('d', 'AI 스타트업 신제품 공개', '', '산업'),
  ];
  it('시선마다 서로 다른 기사를 고른다', () => {
    const picks = pickLenses(pool);
    expect(picks.map((p) => p.id)).toEqual(['mincheol', 'haeun', 'junseo', 'soyul']);
    expect(new Set(picks.map((p) => p.article.id)).size).toBe(4);
  });
  it('분석가는 숫자가 많은 기사, 이야기꾼은 사람 이야기를 고른다', () => {
    const picks = pickLenses(pool);
    expect(picks.find((p) => p.id === 'mincheol')!.article.id).toBe('a');
    expect(picks.find((p) => p.id === 'haeun')!.article.id).toBe('b');
  });
  it('기사가 2건 미만이면 빈 배열', () => {
    expect(pickLenses([pool[0]])).toEqual([]);
  });
  it('단서가 없어도 남은 기사를 받아 중복 없이 채운다', () => {
    const picks = pickLenses([lens('x', '무난한 소식'), lens('y', '또 다른 소식'), lens('z', '세 번째 소식')]);
    expect(new Set(picks.map((p) => p.article.id)).size).toBe(picks.length);
    expect(picks.length).toBe(3);
  });
});
