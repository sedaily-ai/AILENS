import { describe, expect, it, vi } from 'vitest';
import { fetchFeed } from '@/features/living-economy/server/feeds';
import { GET } from './route';

vi.mock('@/features/living-economy/server/feeds', () => ({ fetchFeed: vi.fn(), fetchHomeLiving: vi.fn() }));

function request(feed: string) {
  return GET(new Request('https://example.com/mylens/data/' + feed), { params: Promise.resolve({ feed }) });
}

describe('생활경제 자료 재방문', () => {
  it('공개 지표만 브라우저에서 30초 재사용한다', async () => {
    const live = { states: {}, src: {}, asOf: '2027-01-01', note: '</script>' };
    vi.mocked(fetchFeed).mockResolvedValueOnce(live);
    const response = await request('live');
    expect(response.headers.get('cache-control')).toBe('private, max-age=30');
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual(live);
  });

  it.each([null, {}, { states: {}, src: null, asOf: '2027-01-01' }])('비정상 응답을 저장하지 않는다 (%j)', async value => {
    vi.mocked(fetchFeed).mockResolvedValueOnce(value);
    const response = await request('live');
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('계정 자료는 이 경로로 열 수 없다', async () => {
    expect((await request('account')).status).toBe(404);
  });
});
