// 공개 지표만 미리 받는다. 계정과 지역 정보는 대시보드에 진입한 뒤에 요청한다.
async function fetchLive(signal?: AbortSignal) {
  const response = await fetch('/mylens/data/live', { signal, credentials: 'omit' });
  if (!response.ok) throw new Error('생활경제 자료 응답 오류');
  return response.json() as Promise<unknown>;
}

// 링크에서 시작한 요청 하나만 다음 진입에 넘긴다. 재방문의 신선도는 HTTP 캐시가 관리한다.
const INTENT_MS = 5000;
let intent: { started: number; request: Promise<unknown> } | undefined;
function recentIntent() {
  return intent && performance.now() - intent.started < INTENT_MS ? intent : undefined;
}

export function prepareLivingLive() {
  if (recentIntent()) return;
  const request = fetchLive();
  intent = { started: performance.now(), request };
  const discard = () => {
    if (intent?.request === request) intent = undefined;
  };
  setTimeout(discard, INTENT_MS);
  request.catch(discard);
}

export function takeLivingLive(signal: AbortSignal) {
  const prepared = recentIntent();
  intent = undefined;
  return prepared?.request ?? fetchLive(signal);
}
