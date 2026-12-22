import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { issues } from '@/features/news-feed/components/memory/data/dialIssues';
import { DIAL_YEAR_DATES } from './dialYears';
import scenes from './annualScenes.json';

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
