import test from 'node:test';
import assert from 'node:assert/strict';
import { indicators, livingPath, memories, memoryPath } from '../src/features/home/homeCards.ts';

test('최근 실적이 있으면 장바구니보다 먼저 노출하고, 미관측을 0원으로 표시하지 않는다', () => {
  const basket = { name: '배', unit: '1개', date: '2026-12-30', price: 3000, before: 2500, change: 20 };
  const profit = { company: '예시', year: 2026, quarter: 3, change: -2 };
  const yellowtail = { observed: null, value: null, through: '2026-12-30', context: '위판 기록 없음' };
  assert.deepEqual(indicators({ yellowtail, profit, basket }).map(c => c.amount), ['미관측', '-2%']);
  assert.equal(indicators({ basket })[0].key, 'basket');
  assert.equal(livingPath('basket'), '/mylens?brief=basket');
  assert.equal(livingPath('https://example.org'), '/mylens');
});

test('타임머신 카드의 실제 날짜와 주제별 이야기 위치를 보존한다', () => {
  const card = { title: '제목', date: '2007-01-07', href: '/timemachine/cards/abc', image: '/photo.webp' };
  const lead = { ...card, href: '/timemachine/topic/ai#story-3' };
  const rows = memories({ day: '2007-01-01', card, columns: [{ category: '기술', image: card.image, lead }] });
  assert.equal(rows[0].category, '20년 전 이맘때');
  assert.equal(rows[0].date, card.date);
  assert.equal(rows[1].path, lead.href);
  assert.equal(memoryPath('/timemachine/../other'), '/timemachine');
  assert.deepEqual(memories({ columns: [null, { lead: {}, image: 'https://example.org/x' }] }), []);
});

test('타로 세 장은 서로 다른 발행일이며 등록된 1면만 연다', async () => {
  const { drawIssues } = await import('../src/features/home/homeCards.ts');
  const dates = drawIssues().map(([date]) => date);
  assert.equal(new Set(dates).size, 3);
  for (const date of dates) {
    const path = '/timemachine/result/' + date;
    assert.equal(memoryPath(path), path);
  }
  assert.equal(memoryPath('/timemachine/result/1999-99-99'), '/timemachine');
});
