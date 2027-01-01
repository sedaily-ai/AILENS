import { useSyncExternalStore } from 'react';

const MINUTE = 60000;
const everyMinute = (update: () => void) => {
  const timer = setInterval(update, MINUTE);
  return () => clearInterval(timer);
};

/** 1분마다 바뀌는 지금 시각(ms). 서버 화면은 캐시되므로 브라우저에서만 값이 있고, 그 전에는 null이다. */
export function useMinute(): number | null {
  const minute = useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / MINUTE), () => null);
  return minute === null ? null : minute * MINUTE;
}
