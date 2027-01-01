import { afterEach, expect, it, vi } from 'vitest';
import { fetchHistory, parseHistory } from './hubHistory';

const sample = {
  id: 'ecos-usd', availability: 'available', unit: '원',
  provenance: { provider: 'ECOS', statCode: '731Y004', itemCode1: '0000001', itemCode2: '0000200', cycle: 'M' },
  labels: Array.from({ length: 12 }, (_, i) => '2025.' + String(i + 1).padStart(2, '0')),
  series: [Array.from({ length: 12 }, (_, i) => 1300 + i)],
  latestPeriod: '2025.12', latestValue: 1311,
};
afterEach(() => { vi.unstubAllGlobals(); });

it('달러 월말 12개 관측치만 받는다', () => {
  const history = parseHistory('usd-krw', sample);
  expect(history?.points).toHaveLength(12);
  expect(history?.points.at(-1)).toEqual({ month: '2025-12', value: 1311 });
  expect(parseHistory('usd-krw', sample, Date.parse('2025-11-15'))).toBeNull();
  expect(parseHistory('base-rate', sample)).toBeNull();
});

it.each([
  { provenance: { ...sample.provenance, itemCode2: '0000100' } },
  { availability: 'unavailable' }, { latestValue: 5 }, { unit: '달러' },
  { labels: ['2025.02', ...sample.labels.slice(1)] },
  { series: [[null, ...sample.series[0].slice(1)]] },
  { series: [sample.series[0].slice(1)] },
])('자료 기준이 바뀌거나 누락된 경우 표시하지 않는다 (%#)', invalid => {
  expect(parseHistory('usd-krw', { ...sample, ...invalid })).toBeNull();
});

it('연결하지 않은 항목은 요청하지 않고 지연·장애·비정상 JSON은 격리한다', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error('timeout'))
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(new Response('{', { headers: { 'content-type': 'application/json' } }))
    .mockResolvedValueOnce(Response.json(sample));
  vi.stubGlobal('fetch', request);
  expect(await fetchHistory('fuel')).toBeNull();
  expect(request).not.toHaveBeenCalled();
  for (let i = 0; i < 3; i++) expect(await fetchHistory('usd-krw')).toBeNull();
  expect((await fetchHistory('usd-krw'))?.points).toHaveLength(12);
  expect(request).toHaveBeenCalledWith('https://open.sedaily.ai/api/indicators/ecos-usd',
    expect.objectContaining({ credentials: 'omit', redirect: 'error', next: { revalidate: 3600 } }));
});
