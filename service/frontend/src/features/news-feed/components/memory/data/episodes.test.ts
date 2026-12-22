import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { snackStories } from './snackStories';
import { seriesCounts } from './seriesCounts';
import { curations } from './curations';
import { episodes } from './episodes';
import { editionUrl } from '../lib/editionUrl';

it('모든 주제의 실제 회차가 목록과 일치하고 최소 5편이다', () => {
  const expected = curations.map(c => c.id);
  for (const topic of expected) {
    const entries = episodes.filter(e => e.topic === topic);
    const count = entries.length + (topic === 'cur-snack' ? snackStories.length : 0);
    expect(count, topic).toBeGreaterThanOrEqual(5);
    expect(seriesCounts[topic], topic).toBe(count);
    for (const e of entries) {
      expect(e.intro.trim()).not.toBe('');
      expect(e.ending.trim()).not.toBe('');
    }
  }
  expect(new Set(episodes.map(e => e.topic))).toEqual(new Set(expected));
  expect(new Set(episodes.map(e => e.title)).size).toEqual(episodes.length);
});

it('지면별 기사 번호, 발췌 좌표와 미리보기 파일을 확인한다', () => {
  for (const { date, articleId, box: [x, y, w, h] } of episodes) {
    expect(existsSync(resolve('public', editionUrl(date).slice(1))), date).toBe(true);
    expect(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 && y + h <= 1.45).toBe(true);
    if (articleId) expect(articleId.split('.')[1].slice(0, 8)).toBe(date.replaceAll('-', ''));
  }
});

it('과자 전용 원고와 일반 회차의 제목과 근거 지면을 함께 확인한다', () => {
  const all = [...snackStories, ...episodes];
  expect(new Set(all.map(item => item.title)).size).toBe(all.length);
  for (const item of snackStories) {
    expect(existsSync(resolve('public', editionUrl(item.date).slice(1)))).toBe(true);
    expect(item.paragraphs.every(text => text.trim().length > 0)).toBe(true);
  }
});

it('기획기사의 소제목마다 발행일이 있는 기사 번호와 본문을 제공한다', () => {
  const features = [...episodes, ...snackStories].filter(story => story.sections?.length);
  expect(features.length).toBeGreaterThanOrEqual(3);
  for (const { sections = [] } of features) {
    expect(new Set(sections.map(s => s.articleId)).size).toBe(sections.length);
    for (const section of sections) {
      expect(section.articleId).toMatch(/^02100311\.\d{8}\d+$/);
      expect(section.heading.trim()).not.toBe('');
      expect(section.paragraphs.length).toBeGreaterThan(0);
      expect(section.paragraphs.every(p => p.trim().length > 0)).toBe(true);
    }
  }
});
