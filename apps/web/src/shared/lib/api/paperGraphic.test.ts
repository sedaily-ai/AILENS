import { afterEach, expect, it, vi } from 'vitest';
import { toLensPreviewSummaries, withLetterLead, type CmsLens } from './cmsPostsApi';

vi.mock('@/shared/config/apiClient', () => ({ CMS_API_URL: 'https://cms.test' }));
afterEach(() => vi.unstubAllGlobals());

const intro = { kind: 'wafer', title: '칩 배치', slot: 'intro', rows: [], anchor: '도입' };
const detail = { ...intro, slot: 'body', anchor: '상세' };
const posts = [{ id: 'sample', paper_section: '전체', lenses: [{ label: '레터', bullets: ['요약'] }] }] as CmsLens[];

it.each(['도입', '정정'])('검증된 리드만 지면으로 전달한다 (%s)', async (lead) => {
  const post = { id: 'sample', lenses: [{ label: '레터', paragraphs: [lead, '상세'], panels: [detail, intro] }] };
  const get = vi.fn().mockResolvedValue(Response.json({ post }));
  vi.stubGlobal('fetch', get);
  const [preview] = await withLetterLead(toLensPreviewSummaries(posts));
  expect(get).toHaveBeenCalledTimes(1);
  expect(preview.lenses[0].panels).toEqual(lead === '도입' ? [intro] : undefined);
  expect(preview.lenses[0].paragraphs).toBeUndefined();
  expect(preview.lenses[0].bullets).toEqual([lead, '상세']);
});

it('상세가 없는 지면은 기존 요약을 보존한다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
  expect(await withLetterLead(posts)).toEqual(posts);
});
