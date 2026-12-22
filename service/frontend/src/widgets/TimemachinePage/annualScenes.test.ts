import { anniversaries, drawDate, scrollTarget } from '@/features/news-feed/components/memory/data/paperCalendar';
import { readingPath } from '@/features/news-feed/components/memory/data/dialStories';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { issues } from '@/features/news-feed/components/memory/data/dialIssues';
import { DIAL_YEAR_DATES } from './dialYears';
import scenes from '@/features/news-feed/components/memory/data/annualScenes.json';

it('모든 다이얼 연도에 판화나 기존 배경 한 장을 연결한다', () => {
  const years = DIAL_YEAR_DATES.map(([year]) => year);
  const assigned = [...issues.map(([day]) => Number(day.slice(0, 4))), 1961, 1962, 1963, 1964, 1965,
    ...scenes.map(scene => scene.year)];
  expect(assigned.sort((a, b) => a - b)).toEqual(years);
  for (const year of years) {
    const file = year === 1960 ? 'seoul-1960-street' : 'eras/' + year;
    expect(existsSync(resolve('public/timemachine', file + '.webp')), file).toBe(true);
  }
});

it('근거 지면과 기사 ID는 같은 날짜에 속한다', () => {
  for (const scene of scenes) {
    expect(scene.date.startsWith(scene.year + '-')).toBe(true);
    expect(new Date(scene.date).toISOString().slice(0, 10)).toBe(scene.date);
    expect(scene.source.trim()).not.toBe('');
    expect(scene.note.trim()).not.toBe('');
    if (scene.articleId) {
      expect(scene.articleId.split('.')[1].slice(0, 8)).toBe(scene.date.replaceAll('-', ''));
    }
  }
});

it('어느 연도에서든 현재 연도를 제외한 서로 다른 세 지면으로 이어진다', () => {
  for (const [year] of DIAL_YEAR_DATES) {
    const { stories } = readingPath(year);
    expect(stories).toHaveLength(3);
    expect(new Set([year, ...stories.map(item => item.year)]).size).toBe(4);
  }
});

it('날짜 뽑기는 현재 날짜와 아직 오지 않은 날짜를 제외한다', () => {
  expect(drawDate('1960-08-01', '1960-08-01')).toBeUndefined();
  expect(drawDate('1960-08-02', '1960-08-01')).toBe('1960-08-01');
});

it('다른 해의 같은 날은 월일이 같고 중복이 없다', () => {
  const stories = anniversaries('2017-08-18');
  expect(new Set([2017, ...stories.map(s => s.year)]).size).toBe(4);
  for (const story of stories) expect(story.date.endsWith('-08-18')).toBe(true);
});

it('휠로 날짜를 고르면 지면이 없는 기간을 건너뛴다', () => {
  expect(scrollTarget('1984-01-01', 1) > '1984-01-01').toBe(true);
  expect(scrollTarget('1984-01-01', -1) < '1984-01-01').toBe(true);
  expect(scrollTarget('2017-08-18', 1)).toBe('2017-08-18');
});
