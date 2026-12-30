import { expect, test } from 'vitest';
import { dayBack, pickDayCard, toDayCard } from './dayCards';

const card = (dateISO: string) => ({ id: dateISO.replaceAll('-', ''), dateISO, title: dateISO, text: '', alt: '' });
const cards = ['2006-03-02', '2006-03-03', '2006-03-10', '2006-03-21', '2006-04-02', '2006-04-15', '2006-05-01', '2006-05-20', '2005-03-05'].map(card);
const pick = (today: string) => pickDayCard(cards, dayBack(today))?.dateISO;

test('20년 전 오늘 기사로 만든 카드가 있으면 그 카드를 고른다', () => {
  for (const day of ['03-02', '03-03', '03-10', '04-15']) expect(pick('2026-' + day)).toBe('2006-' + day);
  expect(toDayCard(cards[0])).toMatchObject({ date: '2006-03-02', href: '/timemachine/memories?card=20060302' });
});

test('그날 카드가 없는 날이 이어져도 날마다 바뀐다', () => {
  let before = pick('2026-01-01');
  for (let n = 1; n < 365; n++) {
    const today = new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
    const now = pick(today);
    expect(now, today).not.toBe(before);
    expect(now?.slice(0, 4)).toBe('2006');
    before = now;
  }
});

test('그해 카드가 없으면 비운다', () => {
  expect(pickDayCard(cards, '1999-01-02')).toBeNull();
});
