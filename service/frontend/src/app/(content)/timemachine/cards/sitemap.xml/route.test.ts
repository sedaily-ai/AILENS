import { expect, it, vi } from 'vitest';
import { publicCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { GET } from './route';

vi.mock('@/widgets/TimemachinePage/journey/archiveSource', () => ({ publicCards: vi.fn() }));

it('공개 목록이 응답하지 않으면 빈 사이트맵이 캐시되지 않도록 한다', async () => {
  vi.mocked(publicCards).mockRejectedValueOnce(new Error('unavailable'));
  const response = await GET();
  expect(response.status).toBe(503);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
});
