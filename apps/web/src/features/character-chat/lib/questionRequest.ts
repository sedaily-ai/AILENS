// /api/v2/lens-chat limits the full message, including the editor context.
export const MESSAGE_LIMIT = 300;
export const REPLY_TIMEOUT_MS = 45_000;

export function characterCount(value: string) {
  return Array.from(value).length;
}

export function questionContext(headline: string, editor: string, focus: string, situation: string | null, life = false) {
  const title = Array.from(headline).slice(0, 64).join('');
  const context = life ? '질문에 직접 답하고 근거 기사 없는 사실은 단정하지 마세요. ' : `사안: ${title}. `;
  const suffix = ` (${context}${editor} 말투로, ${focus}${situation ? `, 독자는 "${situation}"` : ''} 답해 주세요)`;
  return { suffix, limit: MESSAGE_LIMIT - characterCount(suffix) };
}

export function waitForReply<T>(request: Promise<T>, controller: AbortController, timeoutMs = REPLY_TIMEOUT_MS): Promise<T> {
  const { signal } = controller;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let onAbort: () => void = () => {};
  const wait = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
    timeout = setTimeout(() => controller.abort(new DOMException('Reply timed out', 'TimeoutError')), timeoutMs);
  });
  return Promise.race([request, wait]).finally(() => {
    clearTimeout(timeout);
    signal.removeEventListener('abort', onAbort);
  });
}
