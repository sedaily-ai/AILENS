import { gzipSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/shared/config/apiClient', () => ({ CMS_API_URL: 'https://cms.test' }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

function packed(posts: unknown[]) {
  return new Response(new Uint8Array(gzipSync(JSON.stringify({ posts }))), {
    headers: { 'content-type': 'application/gzip' },
  });
}

it('서버 대용량 목록을 한 번 받아 순서와 모든 형식별 내용을 보존한다', async () => {
  const { fetchLensPosts } = await import('./cmsPostsApi');
  const posts = Array.from({ length: 1000 }, (_, i) => ({
    id: String(i), date: '2027-01-01', headline: '제목',
    lenses: [{ label: '레터', bullets: ['요약'], keywords: [{ term: '금리', explain: '설명' }] }],
  }));
  const request = vi.fn().mockResolvedValueOnce(packed(posts));
  vi.stubGlobal('fetch', request);
  expect(await fetchLensPosts()).toEqual(posts);
  expect(await fetchLensPosts()).toEqual(posts);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith('https://cms.test/api/v2/posts?channel=lens&limit=1000&packed=gzip', {
    cache: 'force-cache', next: { tags: ['posts:lens'], revalidate: 300 },
  });
});

it('작은 목록과 브라우저 요청은 원래 JSON 주소를 사용한다', async () => {
  const { fetchLensPosts } = await import('./cmsPostsApi');
  const request = vi.fn(async () => Response.json({ posts: [] }));
  vi.stubGlobal('fetch', request);
  await fetchLensPosts(199);
  vi.stubGlobal('window', {});
  await fetchLensPosts(1000);
  expect(request).toHaveBeenNthCalledWith(1, 'https://cms.test/api/v2/posts?channel=lens&limit=199', expect.anything());
  expect(request).toHaveBeenNthCalledWith(2, 'https://cms.test/api/v2/posts?channel=lens&limit=1000', { cache: 'no-store' });
});

it('압축이 깨졌을 때 원래 주소에서 한 번만 다시 받는다', async () => {
  const { fetchLensPosts } = await import('./cmsPostsApi');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const request = vi.fn()
    .mockResolvedValueOnce(new Response('broken', { headers: { 'content-type': 'application/gzip' } }))
    .mockResolvedValueOnce(Response.json({ posts: [{ id: 'ok' }] }));
  vi.stubGlobal('fetch', request);
  expect(await fetchLensPosts(200)).toEqual([{ id: 'ok' }]);
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenLastCalledWith('https://cms.test/api/v2/posts?channel=lens&limit=200', expect.anything());
});

it('사이트맵은 경계일 중복을 제거하고 1,000건 밖의 과거 기사까지 이어 받는다', async () => {
  const { fetchAllLensPosts } = await import('./cmsPostsApi');
  const posts = Array.from({ length: 1000 }, (_, i) => ({ id: String(i), date: '2026-07-02' }));
  const older = { id: 'older', date: '2026-07-01' };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const params = new URL(url).searchParams;
    if (!params.has('date')) return packed(posts);
    expect(params.has('packed')).toBe(false);
    return Response.json({ posts: params.get('date') === older.date ? [older] : [posts[999]] });
  }));
  expect(await fetchAllLensPosts()).toEqual([...posts, older]);
});

it('발행 직후 사이트맵의 백그라운드 갱신은 기존 목록을 새 결과로 저장하지 않는다', async () => {
  const { fetchAllLensPosts, markLensListMemoStale } = await import('./cmsPostsApi');
  const request = vi.fn().mockResolvedValueOnce(packed([{ id: 'old' }])).mockResolvedValueOnce(packed([{ id: 'new' }]));
  vi.stubGlobal('fetch', request);
  expect(await fetchAllLensPosts()).toEqual([{ id: 'old' }]);
  markLensListMemoStale();
  expect(await fetchAllLensPosts()).toEqual([{ id: 'old' }]);
  await vi.waitFor(async () => expect(await fetchAllLensPosts()).toEqual([{ id: 'new' }]));
  expect(request).toHaveBeenCalledTimes(2);
});

it('사이트맵 갱신 실패 후 기존 목록은 유지하고 다음 요청에서 바로 재시도한다', async () => {
  const { fetchAllLensPosts, markLensListMemoStale } = await import('./cmsPostsApi');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const request = vi.fn()
    .mockResolvedValueOnce(packed([{ id: 'old' }]))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(packed([{ id: 'recovered' }]));
  vi.stubGlobal('fetch', request);
  await fetchAllLensPosts();
  markLensListMemoStale();
  expect(await fetchAllLensPosts()).toEqual([{ id: 'old' }]);
  await vi.waitFor(async () => expect(await fetchAllLensPosts()).toEqual([{ id: 'recovered' }]));
  expect(request).toHaveBeenCalledTimes(4);
});
