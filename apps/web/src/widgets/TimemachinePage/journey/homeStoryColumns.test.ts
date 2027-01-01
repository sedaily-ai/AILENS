import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { curations } from '@/features/news-feed/components/memory/data/curations';
import { opensAsScene } from '@/features/news-feed/components/memory/data/topicThemes';
import { HOME_TOPICS, homeStoryColumns } from './homeStoryColumns';

test('이어 읽는 주제만, 빠짐없이 싣는다', () => {
  const scrolling = curations.filter((item) => !opensAsScene(item)).map((item) => item.id);
  expect(Object.keys(HOME_TOPICS).sort()).toEqual(scrolling.sort());
});

const days = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 11, 31 + i)).toISOString().slice(0, 10));

test('날마다 세 칸이고, 칸마다 삽화 한 장과 글 세 편이 있다', () => {
  for (const day of days) {
    const columns = homeStoryColumns(day);
    expect(columns).toHaveLength(3);
    for (const column of columns) {
      expect(existsSync('public' + column.image)).toBe(true);
      expect(column.excerpt.length).toBeGreaterThan(80);
      expect(new Set([column.lead, ...column.more].map((story) => story.href)).size).toBe(3);
    }
  }
});

test('이틀 연속 같은 주제가 없고, 여드레면 모든 주제가 나온다', () => {
  const shown = days.map((day) => homeStoryColumns(day).map((column) => column.id));
  shown.slice(1).forEach((ids, i) => expect(ids.some((id) => shown[i].includes(id))).toBe(false));
  expect(new Set(shown.slice(0, 8).flat()).size).toBe(8);
});
