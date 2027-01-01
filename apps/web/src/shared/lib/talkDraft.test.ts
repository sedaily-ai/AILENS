import { afterEach, expect, it, vi } from 'vitest';
import { readTalkDraft, saveTalkDraft } from './talkDraft';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('대화 링크에는 질문 대신 식별자만 전달하고 최신 질문만 10분간 복원한다', () => {
  vi.useFakeTimers();
  const data = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
    getItem: (k: string) => data.get(k),
  });
  const first = saveTalkDraft('첫 질문');
  expect(first).toBeTruthy();
  expect(first).not.toContain('첫 질문');
  expect(readTalkDraft(first)).toBe('첫 질문');
  const second = saveTalkDraft('다음 질문');
  expect(readTalkDraft(first)).toBeUndefined();
  expect(readTalkDraft(second)).toBe('다음 질문');
  vi.advanceTimersByTime(600_001);
  expect(readTalkDraft(second)).toBeUndefined();
  expect(data.size).toBe(0);
});

it('저장소가 차단되면 주소에 넣을 값이 없다', () => {
  vi.stubGlobal('sessionStorage', undefined);
  expect(saveTalkDraft('질문')).toBeNull();
  expect(readTalkDraft('unknown')).toBeUndefined();
});
