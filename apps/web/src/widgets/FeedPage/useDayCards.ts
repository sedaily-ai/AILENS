import { useEffect, useState } from 'react';
import type { DayCards } from '@/features/news-feed';
import { kstTodayStr } from '@/shared/lib/date/date';
import { dayBack } from '@/widgets/TimemachinePage/journey/dayCards';

/** 서버가 고른 오늘의 카드와 이야기. 자정 직후처럼 보관된 화면의 날짜가 지났을 때만 오늘 것으로 다시 받는다. */
export function useDayCards(initial?: DayCards) {
  const [picked, setPicked] = useState(initial);
  const servedDay = initial?.day;
  useEffect(() => {
    if (!servedDay || servedDay === dayBack(kstTodayStr())) return;
    const controller = new AbortController();
    fetch('/api/home-cards', { signal: controller.signal, cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<DayCards>) : Promise.reject(new Error('unavailable'))))
      .then(setPicked)
      .catch(() => { /* 받지 못하면 서버가 준 것을 그대로 둔다. */ });
    return () => controller.abort();
  }, [servedDay]);
  return picked;
}
