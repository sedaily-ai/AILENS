import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseMemoryStat, startWebMemoryLog } from './webMemory';

const { subscribe } = vi.hoisted(() => ({ subscribe: vi.fn() }));
vi.mock('node:diagnostics_channel', () => ({ channel: () => ({ subscribe }) }));
vi.mock('node:fs/promises', () => ({ readFile: async () => { throw new Error('unavailable'); } }));

describe('web-memory', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('reads v2 and v1 in MiB without double-counting nested totals', () => {
    expect(parseMemoryStat('anon 2097152\nfile 1048576\nfile_mapped 524288')).toEqual({ anonMiB: 2, fileMiB: 1 });
    expect(parseMemoryStat('rss 0\ntotal_rss 2097152\ntotal_cache 0')).toEqual({ anonMiB: 2, fileMiB: 0 });
    expect(parseMemoryStat('')).toEqual({ anonMiB: null, fileMiB: null });
  });

  it('logs once per interval even without cgroup access and never records URLs', async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    startWebMemoryLog();
    startWebMemoryLog();
    expect(subscribe).toHaveBeenCalledTimes(1);
    const finish = subscribe.mock.calls[0][0];
    for (const url of ['/article', '/_next/image?url=private', '/_next/image?url=private']) {
      finish({ request: { url }, response: { getHeader: () => 'MISS' } });
    }
    await vi.advanceTimersByTimeAsync(120_000);
    expect(log).toHaveBeenCalledTimes(3);
    expect(JSON.parse(log.mock.calls[1][0])).toMatchObject({
      event: 'web-memory', responses: 3, images: 2, imageMisses: 2, imageHits: 0, fileMiB: null,
    });
    expect(JSON.parse(log.mock.calls[2][0])).toMatchObject({ responses: 0, images: 0 });
    expect(JSON.stringify(log.mock.calls)).not.toContain('private');
  });
});
