import { expect, it } from 'vitest';
import type { ChatStory } from '../types';
import { perspectivesOf } from './storyPerspectives';

const story: ChatStory = {
  id: 'test', headline: '시내버스 노선 개편', deck: '', category: '사회',
  photo: null, bullets: [], mainEditor: 'junseo',
};

it('각 관점에 해당하는 기사 문장만 붙인다', () => {
  const bullets = [
    '시내버스 이용객이 작년보다 15% 늘었다.',
    '주민은 환승 시간이 길어졌다고 말했다.',
    '새 노선은 10월부터 시행된다.',
    '통근 시간대에 주요 교통 거점이 바뀐다.',
  ];
  expect(perspectivesOf({ ...story, bullets }).map(p => p.excerpt)).toEqual(bullets);
});

it('겹치는 기사 문장은 한 번만 보여 주고 근거가 없는 관점에는 질문을 남긴다', () => {
  const line = '시민 200명이 지원을 신청했다.';
  const rows = perspectivesOf({ ...story, deck: line, bullets: [line, story.headline, '잘린 문장…'] });
  expect(rows.filter(row => row.excerpt).map(row => row.excerpt)).toEqual([line]);
  expect(rows).toHaveLength(4);
  expect(rows.every(row => row.question.endsWith('?'))).toBe(true);
});

it('저장 당시 기사 발췌가 없던 기록에도 네 관점을 표시한다', () => {
  expect(perspectivesOf(story).map(p => p.excerpt)).toEqual([undefined, undefined, undefined, undefined]);
});
