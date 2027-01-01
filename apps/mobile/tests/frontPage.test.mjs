import test from 'node:test';
import assert from 'node:assert/strict';
import { frontStories } from '../src/features/home/model.ts';

const paper = [
  { id: 'b', paper_section: '전체', display_order: 2, date: '2027-01-01' },
  { id: 'a', paper_section: '전체', display_order: 1, date: '2027-01-01' },
  { id: 'c', paper_section: '산업', display_order: 1, date: '2027-01-01' },
];

test('같은 날은 지면 순서로 보여주고 다른 면과 섞지 않는다', () => {
  assert.deepEqual(frontStories(paper, paper, '전체').map(p => p.id), ['a', 'b']);
  assert.deepEqual(frontStories(paper, paper, '산업').map(p => p.id), ['c']);
  assert.deepEqual(frontStories(paper, paper, '시그널'), []);
});

test('휴간일에는 종합에 온라인 기사를 먼저 노출하고 다른 면은 유지한다', () => {
  const online = { id: 'news', date: '2027-01-02' };
  const latest = [online, ...paper];
  assert.equal(frontStories(paper, latest, '전체')[0], online);
  assert.equal(frontStories(paper, latest, '산업')[0].id, 'c');
  assert.deepEqual(frontStories([], [], '전체'), []);
});

test('지면이 없는 경우에도 대표 기사는 최대 4건이다', () => {
  const latest = Array.from({ length: 8 }, (_, id) => ({ id }));
  assert.deepEqual(frontStories([], latest, '전체'), latest.slice(0, 4));
});
