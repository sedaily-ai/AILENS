import { describe, expect, it } from 'vitest';
import { barcodeBackground, barcodeBars, dayReceiptContent, issuedDate, yearsAgo } from './dayReceipt';

const today = '2026-12-17';

describe('dayReceiptContent', () => {
  it('시급·물가 자료가 있는 날은 두 줄과 경과 기간을 만든다', () => {
    const content = dayReceiptContent('2002-06-05', null, today);
    expect(content.lines.map(line => line.label)).toEqual(['최저시급', '그때 1억 원']);
    expect(content.elapsed).toMatch(/^24년/);
    expect(content.sources).toEqual(['최저임금위원회', '한국은행 ECOS']);
  });
  it('그날 서울경제 제목이 있으면 한 줄을 더하고 빅카인즈를 출처에 넣는다', () => {
    const content = dayReceiptContent('2002-06-05', '월드컵 한국 폴란드 꺾었다', today);
    const last = content.lines.at(-1);
    expect(last).toMatchObject({ label: '그날 서울경제', value: '월드컵 한국 폴란드 꺾었다', wide: true });
    expect(content.sources).toContain('빅카인즈');
  });
  it('자료가 없는 날의 줄은 만들지 않는다 — 나이·연금 줄은 어떤 날에도 없다', () => {
    const content = dayReceiptContent('1950-01-01', null, today);
    expect(content.lines).toEqual([]);
    for (const date of ['1988-01-01', '2002-06-05', '2020-03-11']) {
      expect(dayReceiptContent(date, null, today).lines.every(line => !/세|연금/.test(line.label + line.value))).toBe(true);
    }
  });
});

describe('barcodeBackground', () => {
  it('같은 날은 늘 같은 모양이고, 날짜가 다르면 모양이 다르다', () => {
    expect(barcodeBackground('2002-06-04')).toBe(barcodeBackground('2002-06-04'));
    expect(barcodeBackground('2002-06-04')).not.toBe(barcodeBackground('2002-06-05'));
  });
  it('막대 사이에 빈 구간이 없어 색이 번지지 않는다', () => {
    const stops = [...barcodeBackground('1988-09-17').matchAll(/(#[0-9a-f]+) (\d+)px (\d+)px/g)];
    expect(stops.length).toBeGreaterThan(10);
    stops.forEach((stop, index) => { if (index > 0) expect(stop[2]).toBe(stops[index - 1][3]); });
  });
});

describe('barcodeBars', () => {
  it('막대가 겹치지 않고 순서대로 이어진다', () => {
    const { bars, width } = barcodeBars('2002-06-04');
    expect(bars).toHaveLength(16);
    bars.forEach((bar, index) => { if (index > 0) expect(bar.x).toBeGreaterThan(bars[index - 1].x + bars[index - 1].w - 1); });
    expect(bars.at(-1)!.x + bars.at(-1)!.w).toBeLessThanOrEqual(width);
  });
});

describe('issuedDate', () => {
  it('발급 시각을 한국 날짜로 바꾸고, 없거나 깨졌으면 오늘을 쓴다', () => {
    expect(issuedDate('2026-12-16T16:00:00.000Z', today)).toBe('2026-12-17');
    expect(issuedDate('2026-12-16T14:59:00.000Z', today)).toBe('2026-12-16');
    expect(issuedDate(undefined, today)).toBe(today);
    expect(issuedDate('', today)).toBe(today);
    expect(issuedDate('깨진 값', today)).toBe(today);
  });
});

describe('yearsAgo', () => {
  it('같은 월·일의 몇 년 전, 윤년 2월 29일은 28일로 맞춘다', () => {
    expect(yearsAgo('2026-12-17', 10)).toBe('2016-12-17');
    expect(yearsAgo('2028-02-29', 1)).toBe('2027-02-28');
  });
});
