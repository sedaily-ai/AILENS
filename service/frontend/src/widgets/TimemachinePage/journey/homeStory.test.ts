import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { curations } from '@/features/news-feed/components/memory/data/curations';
import { homeStory } from './homeStory';

test('많이 읽힌 이야기가 있으면 그 이야기를 올린다', () => {
  expect(homeStory('2026-12-30', 'cur-ramen')).toMatchObject({ id: 'cur-ramen', href: '/timemachine/topic/cur-ramen', popular: true });
});

test('읽은 수가 아직 없으면 날마다 다른 이야기를 올리고 인기라고 하지 않는다', () => {
  const days = Array.from({ length: curations.length }, (_, n) => homeStory(new Date(Date.UTC(2026, 11, 30 + n)).toISOString().slice(0, 10), n % 2 ? null : 'unknown'));
  expect(new Set(days.map((story) => story.id)).size).toBe(curations.length);
  expect(days.some((story) => story.popular)).toBe(false);
});

test('서버가 세는 이야기 목록이 화면의 이야기 목록과 같다', () => {
  const source = readFileSync(new URL('../../../../../lens-cms-api/story_views.py', import.meta.url), 'utf8');
  const ids = source.match(/STORY_IDS = frozenset\(\{([\s\S]*?)\}\)/)![1].match(/[a-z]+-[a-z]+/g)!;
  expect(ids.sort()).toEqual(curations.map((item) => item.id).sort());
});
