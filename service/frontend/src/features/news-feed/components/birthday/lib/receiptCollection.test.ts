import { describe, expect, it } from 'vitest';
import { COLLECTION_LIMIT, RANDOM_FROM, STAMP_COMPLETE, addReceipt, decadeOf, newestFirst, parseCollection, completedStamp, randomDay, removeReceipt, stampBoard } from './receiptCollection';

const at = '2026-12-17T00:00:00.000Z';

describe('parseCollection', () => {
  it('비어 있거나 깨진 값은 빈 수첩', () => {
    expect(parseCollection(null)).toEqual([]);
    expect(parseCollection('{')).toEqual([]);
    expect(parseCollection('{"a":1}')).toEqual([]);
  });
  it('형식이 다른 항목과 범위를 벗어난 날짜, 같은 날짜 중복은 버린다', () => {
    const raw = JSON.stringify([
      { date: '1990-05-04', issuedAt: at, no: 1 },
      { date: '1990-05-04', issuedAt: at, no: 2 },
      { date: '1800-01-01', issuedAt: at, no: 3 },
      { date: '2002-06-05', issuedAt: at, no: 0 },
      { date: '2002-06-05', issuedAt: 1, no: 4 },
      null,
      { date: '2002-06-05', issuedAt: at, no: 5 },
    ]);
    expect(parseCollection(raw).map(r => r.date)).toEqual(['1990-05-04', '2002-06-05']);
  });
});

describe('addReceipt', () => {
  it('번호는 가장 큰 번호 다음이고, 한 장을 빼도 다른 번호는 그대로다', () => {
    let list = addReceipt([], '1990-05-04', at).list;
    list = addReceipt(list, '2002-06-05', at).list;
    list = addReceipt(list, '1988-09-17', at).list;
    expect(list.map(r => r.no)).toEqual([1, 2, 3]);
    list = removeReceipt(list, '2002-06-05');
    expect(list.map(r => r.no)).toEqual([1, 3]);
    expect(addReceipt(list, '2010-01-01', at).added?.no).toBe(4);
  });
  it('이미 모은 날짜는 다시 모으지 않는다', () => {
    const first = addReceipt([], '1990-05-04', at).list;
    const again = addReceipt(first, '1990-05-04', at);
    expect(again.added).toBeNull();
    expect(again.list).toBe(first);
  });
  it('상한을 넘으면 모으지 않는다', () => {
    const full = Array.from({ length: COLLECTION_LIMIT }, (_, index) => ({ date: '1990-05-04', issuedAt: at, no: index + 1 }));
    expect(addReceipt(full, '2002-06-05', at).added).toBeNull();
  });
});

describe('제목', () => {
  it('발급할 때 받은 제목을 담고, 빈 값은 담지 않으며, 저장된 값을 되살릴 때 길이를 자른다', () => {
    const { added } = addReceipt([], '2002-06-05', at, '  월드컵 16강  ');
    expect(added?.headline).toBe('월드컵 16강');
    expect(addReceipt([], '2002-06-05', at, '   ').added).not.toHaveProperty('headline');
    expect(addReceipt([], '2002-06-05', at, null).added).not.toHaveProperty('headline');
    const raw = JSON.stringify([{ date: '2002-06-05', issuedAt: at, no: 1, headline: '가'.repeat(300) }]);
    expect(parseCollection(raw)[0].headline).toHaveLength(120);
  });
});

describe('도장판', () => {
  it('1950년대 이전은 한 칸으로 묶는다', () => {
    expect(decadeOf('1923-03-01')).toBe(1950);
    expect(decadeOf('1957-03-01')).toBe(1950);
    expect(decadeOf('1990-12-31')).toBe(1990);
  });
  it('오늘이 속한 연대까지 칸이 있고 칸마다 모은 수를 센다', () => {
    let list = addReceipt([], '1990-05-04', at).list;
    list = addReceipt(list, '1999-01-01', at).list;
    list = addReceipt(list, '2024-02-02', at).list;
    const board = stampBoard(list, '2026-12-17');
    expect(board[0]).toEqual({ decade: 1950, label: '~1950s', count: 0, done: false });
    expect(board.at(-1)).toEqual({ decade: 2020, label: '2020s', count: 1, done: false });
    expect(board.find(stamp => stamp.decade === 1990)?.count).toBe(2);
    expect(board).toHaveLength(8);
  });
  it('최근에 모은 순으로 보여 준다', () => {
    let list = addReceipt([], '1990-05-04', at).list;
    list = addReceipt(list, '2002-06-05', at).list;
    expect(newestFirst(list).map(r => r.date)).toEqual(['2002-06-05', '1990-05-04']);
  });
});

describe('도장 완성', () => {
  it(`한 연대에 ${STAMP_COMPLETE}장을 모으면 완성`, () => {
    let list = addReceipt([], '1990-01-01', at).list;
    list = addReceipt(list, '1991-01-01', at).list;
    expect(stampBoard(list, '2026-12-17').find(stamp => stamp.decade === 1990)?.done).toBe(false);
    list = addReceipt(list, '1992-01-01', at).list;
    expect(stampBoard(list, '2026-12-17').find(stamp => stamp.decade === 1990)?.done).toBe(true);
  });
});

describe('randomDay', () => {
  const today = '2026-12-17';
  it('첫 날과 오늘 사이의 실제 날짜를 낸다', () => {
    expect(randomDay(today, [], () => 0)).toBe(RANDOM_FROM);
    expect(randomDay(today, [], () => 0.999999999)).toBe(today);
  });
  it('이미 모은 날은 피해 다시 뽑는다', () => {
    const values = [0, 0, 0.5];
    expect(randomDay(today, [RANDOM_FROM], () => values.shift() ?? 0.5)).not.toBe(RANDOM_FROM);
  });
  it('계속 겹쳐도 멈추고 날짜를 돌려준다', () => {
    expect(randomDay(today, [RANDOM_FROM], () => 0)).toBe(RANDOM_FROM);
  });
});

describe('completedStamp', () => {
  const today = '2026-12-17';
  it('연대의 3장째를 모으는 순간에만 그 연대 도장을 돌려준다', () => {
    let list = addReceipt([], '1990-01-01', at).list;
    expect(completedStamp(list, '1991-01-01', today)).toBeNull();
    list = addReceipt(list, '1991-01-01', at).list;
    expect(completedStamp(list, '1992-01-01', today)).toMatchObject({ decade: 1990, label: '1990s', count: 3, done: true });
  });
  it('이미 모은 날짜, 다른 연대, 이미 완성된 연대는 해당 없다', () => {
    let list = addReceipt([], '1990-01-01', at).list;
    list = addReceipt(list, '1991-01-01', at).list;
    expect(completedStamp(list, '1991-01-01', today)).toBeNull();
    expect(completedStamp(list, '2002-06-04', today)).toBeNull();
    list = addReceipt(list, '1992-01-01', at).list;
    expect(completedStamp(list, '1993-01-01', today)).toBeNull();
  });
});
