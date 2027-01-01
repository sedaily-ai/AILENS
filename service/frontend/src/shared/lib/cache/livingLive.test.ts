import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepareLivingLive, takeLivingLive } from './livingLive';

describe('생활경제 공개 지표 미리 받기', () => {
  const signal = new AbortController().signal;
  const request = vi.fn(async () => Response.json({ asOf: 'today' }));

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', request);
  });
  afterEach(() => {
    vi.advanceTimersByTime(6000);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    request.mockClear();
  });

  it('터치와 포커스가 연이어 와도 진행 중인 요청을 한 번만 넘긴다', async () => {
    prepareLivingLive();
    prepareLivingLive();
    await expect(takeLivingLive(signal)).resolves.toEqual({ asOf: 'today' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/mylens/data/live', expect.objectContaining({ credentials: 'omit' }));
    await takeLivingLive(signal);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('미리 받지 않은 직접 진입에는 취소 신호를 전달한다', async () => {
    await takeLivingLive(signal);
    expect(request).toHaveBeenCalledWith('/mylens/data/live', { credentials: 'omit', signal });
  });

  it('5초가 지난 결과를 재사용하지 않는다', async () => {
    prepareLivingLive();
    await vi.advanceTimersByTimeAsync(5001);
    await takeLivingLive(signal);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('미리 받기가 실패한 뒤 진입하면 다시 요청한다', async () => {
    request.mockResolvedValueOnce(new Response(null, { status: 503 }));
    prepareLivingLive();
    await vi.advanceTimersByTimeAsync(1);
    await expect(takeLivingLive(signal)).resolves.toEqual({ asOf: 'today' });
    expect(request).toHaveBeenCalledTimes(2);
  });
});
