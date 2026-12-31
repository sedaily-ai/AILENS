import { unstable_cache } from 'next/cache';
import { SITE_URL } from '@/shared/constants/site';
import { kstTodayStr } from '@/shared/lib/date/date';
import { buildArchive } from './archive';
import type { DayCards } from '@/features/news-feed';
import { dayBack, pickDayCard, toDayCard } from './dayCards';
import { homeStoryColumns } from './homeStoryColumns';
import { series } from './memoryCardData';
import { withPreview } from './preview';
import { directory, withEditions, withPublished } from './published';

// 서버 전용: 카드 목록을 받아 검색할 수 있게 만든다. /api/memory-archive와 홈이 함께 쓴다.
const cache = new Map<boolean,{until:number, value:Promise<ReturnType<typeof buildArchive>>}>();

async function read(url:string) {
  const res=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw new Error('Catalog unavailable');
  const rows=await res.json();
  if (!Array.isArray(rows)) throw new Error('Invalid catalog');
  return rows;
}

export function archive(preview:boolean) {
  const hit=cache.get(preview);
  if (hit && hit.until>Date.now()) return hit.value;
  const value=Promise.all([
    read(SITE_URL+directory+'catalog.json').catch(()=>[]),
    preview ? read('http://127.0.0.1:3246/list') : read(SITE_URL+directory+'editions/index.json'),
  ]).then(([live,drafts])=>buildArchive((preview ? withPreview : withEditions)(withPublished(live),drafts)));
  cache.set(preview,{value,until:Date.now()+30000});
  value.catch(()=>{if(cache.get(preview)?.value===value) cache.delete(preview);});
  return value;
}

const cardOf = (search: ReturnType<typeof buildArchive>, day: string) => {
  const card = pickDayCard(search.inYear(day.slice(0, 4)), day);
  return card && toDayCard(card);
};
// 고른 한 장만 5분 동안 보관한다. 홈을 열 때마다 1.5MB 목록을 다시 받지 않게 한다.
const pickCard = unstable_cache(async (day: string) => cardOf(await archive(false), day), ['home-day-card'], { revalidate: 300 });

/** 홈에서 날마다 바뀌는 것 — 20년 전 오늘의 카드뉴스와 이어 읽는 이야기 칸. 카드 목록을 받지 못하면 앱에 들어 있는 카드에서 고른다. */
export async function homeDayCards(): Promise<DayCards> {
  const today = kstTodayStr();
  const day = dayBack(today);
  const card = await pickCard(day).catch(() => cardOf(buildArchive(series), day));
  return { day, card, columns: homeStoryColumns(today) };
}
