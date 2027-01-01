import { expect, it, vi } from 'vitest';
import { characterCount, MESSAGE_LIMIT, questionContext, REPLY_TIMEOUT_MS, waitForReply } from './questionRequest';

it('기사·에디터·상황을 포함한 전송 메시지 길이를 서버 기준으로 계산한다', () => {
  const context = questionContext('🔎'.repeat(100), '이야기꾼', '사람의 입장 중심으로', '취업 준비');
  const message = '🙂'.repeat(context.limit) + context.suffix;
  expect(characterCount(message)).toBe(MESSAGE_LIMIT);
  expect(message).toContain('취업 준비');
  expect(context.suffix).not.toContain('\uFFFD');
  expect(questionContext('짧은 제목', '이야기꾼', '사람의 입장 중심으로', null).limit).toBeGreaterThan(context.limit);
});

it('응답이 오지 않으면 제한 시간에 대기를 끝낸다', async () => {
  vi.useFakeTimers();
  try {
    const controller = new AbortController();
    const response = waitForReply(new Promise(() => {}), controller);
    const rejected = expect(response).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS);
    await rejected;
    expect(controller.signal.aborted).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

it('기다리기를 중단하면 늦게 도착한 기존 답변을 반영하지 않는다', async () => {
  const controller = new AbortController();
  let finish!: (answer: string) => void;
  const response = waitForReply(new Promise<string>(resolve => { finish = resolve; }), controller);
  controller.abort();
  finish('늦게 도착한 답변');
  await expect(response).rejects.toMatchObject({ name: 'AbortError' });
});

it('정상 답변이 도착하면 후속 제한 시간 처리를 취소한다', async () => {
  vi.useFakeTimers();
  try {
    const controller = new AbortController();
    await expect(waitForReply(Promise.resolve('답변'), controller)).resolves.toBe('답변');
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS);
    expect(controller.signal.aborted).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
