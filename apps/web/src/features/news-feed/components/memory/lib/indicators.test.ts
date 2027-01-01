import { describe, expect, it } from 'vitest';
import type { AssetYearFile } from '../../birthday/data/birthdayAssets';
import { indicatorRows } from './indicators';

const file: AssetYearFile = {
  year: 2009,
  cpi: [['2009-10', 89.4], ['2009-11', 89.6]],
  usdkrw: { daily: [['2009-11-26', 1168.5], ['2009-11-27', 1170.2], ['2009-12-01', 1160]], monthly: [['2009-11', 1167.9]] },
};

describe('indicatorRows', () => {
  it('최저시급·환율·물가 3종을 기준과 출처와 함께 만든다', () => {
    const rows = indicatorRows('2009-11-27', file);
    expect(rows.map(row => row.key)).toEqual(['wage', 'usd', 'cpi']);
    expect(rows[0]).toMatchObject({ label: '최저시급', value: '4,000원', source: '최저임금위원회' });
    expect(rows[1]).toMatchObject({ value: '1,170.20원', basis: '그날 종가', source: '한국은행 ECOS' });
    expect(rows[2]).toMatchObject({ value: '89.6', source: '국가데이터처' });
    expect(rows.every(row => row.basis && row.source)).toBe(true);
  });
  it('휴일이면 직전 영업일 값을 쓰고 그 날짜를 밝힌다', () => {
    const usd = indicatorRows('2009-11-28', file).find(row => row.key === 'usd');
    expect(usd?.basis).toBe('직전 영업일(2009-11-27) 종가');
    expect(usd?.value).toBe('1,170.20원');
  });
  it('직전 값이 너무 오래됐으면 그날의 값으로 보지 않고 줄을 만들지 않는다', () => {
    expect(indicatorRows('2009-12-20', file).find(row => row.key === 'usd')).toBeUndefined();
  });
  it('일별 종가 이전 시기는 월평균이라고 밝힌다', () => {
    const early: AssetYearFile = { year: 1985, usdkrw: { daily: [], monthly: [['1985-05', 890.6]] } };
    const usd = indicatorRows('1985-05-10', early).find(row => row.key === 'usd');
    expect(usd).toMatchObject({ value: '890.60원', basis: '그달 월평균' });
  });
  it('자료 파일이 없으면 최저시급만, 시급 자료도 없는 날은 빈 목록(추정으로 채우지 않는다)', () => {
    expect(indicatorRows('2009-11-28', null).map(row => row.key)).toEqual(['wage']);
    expect(indicatorRows('1950-01-01', null)).toEqual([]);
  });
});
