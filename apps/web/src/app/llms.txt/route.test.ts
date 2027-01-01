import { expect, it, vi } from 'vitest';
import { GET } from './route';
import { fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';

vi.mock('@/shared/lib/api/cmsPostsApi', () => ({
  fetchCmsPosts: async () => [{ id: 'a', keywords: [{term:'GDP', explain:'국내총생산'}] }],
  fetchLensPosts: vi.fn(async () => ['01', '02', '02', '08', '09'].map(day => ({
    id:day, date:'2026-12-'+day, category:'산업', lenses:[],
  }))),
}));

it('KST 기준 오늘과 중복을 제외하며 불완전한 조회 결과로 규모를 추정하지 않는다', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-08T15:01:00Z'));
    const text = await (await GET()).text();
    expect(text).toContain('2026-12-02~2026-12-08 지면일 기준 오늘의 시선 2건');
    expect(text).toContain('용어 1개');
    expect(text).toContain('백상 장기영 (1916~1977)');
    expect(text).toContain('CEO & Publisher 손동영');
    expect(text).toContain('WAN-IFRA Digital Media Awards APAC 2026');
    expect(text).toContain('Gold — Best AI-driven News Product, Format or Strategy (AI LINK)');
    expect(text).toContain('Gold — Best Newsletter (AI PRISM)');
    expect(text).toContain('Silver — Most Innovative Digital Product (AI NOVA)');
    expect(text).toContain('(Winner, AI LINK)');
    expect(text).toContain('발행 후 점검');
    // 레터는 정해진 날 없이 올라오고, 지면은 휴간일에 없다.
    expect(text).toContain('수시로 올라오며');
    expect(text).toContain('신문이 없는 날에는 지면 주소가 열리지 않는다');
    expect(text).not.toContain('매일');
    vi.mocked(fetchLensPosts).mockResolvedValueOnce([]);
    const unavailable = await (await GET()).text();
    expect(unavailable).not.toMatch(/하루 평균|용어 \d/);
  } finally {
    vi.useRealTimers();
  }
});
