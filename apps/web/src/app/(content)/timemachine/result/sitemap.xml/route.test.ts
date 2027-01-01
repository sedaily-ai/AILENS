import { expect, test } from 'vitest';
import { archivedDates, archivedPaper } from '@/features/news-feed/components/memory/data/paperCalendar';
import { GET } from './route';

test('지면 사이트맵은 실제 보관 날짜만 한 번씩 연결하고 휴간일과 실시간 조회는 뺀다', async () => {
  const dates = archivedDates();
  expect(new Set(dates).size).toBe(dates.length);
  expect(dates.every(day => archivedPaper(day) === day)).toBe(true);
  const xml = await GET().text();
  expect(xml).toContain('/timemachine/result/1960-08-01<');
  expect(xml).toContain('/1960/08/19600801.jpg<');
  expect(xml).not.toContain('/timemachine/result/1996-09-29<');
  expect(xml.match(/<image:loc>/g)).toHaveLength(dates.length);
  expect(archivedPaper('2999-01-01')).toBeNull();
});
