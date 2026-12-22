import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@/shared/config/apiClient', () => ({ CMS_API_URL: 'https://cms.test' }));
import { fetchLensCards, loadArticle } from './cmsPostsApi';

afterEach(() => { vi.unstubAllGlobals(); });

it('does not retry a missing article', async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', request);
  expect(await loadArticle('old')).toBeNull();
  expect(request).toHaveBeenCalledOnce();
});
it('does not cache a temporary failure as a missing article', async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', request);
  await expect(loadArticle('current')).rejects.toThrow('503');
  expect(request).toHaveBeenCalledTimes(2);
});
it('shares card requests and uses the publish invalidation tag', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ cards: [{ id: 'article' }] }));
  vi.stubGlobal('fetch', request);
  const [a, b] = await Promise.all([fetchLensCards(), fetchLensCards()]);
  expect(a).toBe(b);
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith('https://cms.test/api/v2/posts/cards/latest',
    { cache: 'force-cache', next: { tags: ['posts:lens'], revalidate: 300 } });
});
