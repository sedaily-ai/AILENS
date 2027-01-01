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

test('웹 카드에서 넘어온 신문 날짜만 허용하고 기존 날짜 주소도 유지한다', () => {
  for (const path of ['/timemachine/result#date=1988-08-01', '/timemachine/result/2009-11-28']) {
    assert.equal(memoryPath(path), path);
  }
  for (const path of ['/timemachine/result/1999-99-99', '/timemachine/result#date=2027-02-29', 'https://example.org/timemachine/result/2009-11-28']) {
    assert.equal(memoryPath(path), '/timemachine');
  }
});
