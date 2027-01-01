import { expect, it } from 'vitest';
import { monthly, parseTrends } from './hubTrends';

const price = {
  id: monthly[0].id, seriesNames: ['전월비'], unit: '%', sourceUrl: monthly[0].url,
  labels: Array.from({ length: 12 }, (_, i) => '24.' + String(i + 1).padStart(2, '0')),
  series: [[0, 0.2, -0.3, 0, 0.5, 0, 0, 0.1, 0.2, 0, 0, -0.1]],
  derived: { lastPeriod: '24.12' },
};
const company = {
  id: 'dart2-firm-00688996', title: 'KB금융 손익 추이', unit: '억 원',
  sourceUrl: 'https://opendart.fss.or.kr', seriesNames: ['영업이익', '당기순이익'],
  labels: ['2021', '2022', '2023'], series: [[null, 0, -5], [1, 2, 3]],
  derived: { cycle: '연간', lastPeriod: '2023' },
};

it('물가 하락과 보합을 보존하고 연도별 미수록, 영업손실과 0원을 구분한다', () => {
  const { charts, earnings, years } = parseTrends({ items: [price, company] });
  expect(charts[0].points.at(-1)).toEqual({ month: '2024-12', value: -0.1 });
  expect(charts[0].points[0].value).toBe(0);
  expect(years).toEqual(['2022', '2023']);
  expect(earnings[0].profits.get('2021')).toBeUndefined();
  expect(earnings[0].profits.get('2022')).toBe(0);
  expect(earnings[0].profits.get('2023')).toBe(-5);
});

it('동일 지표 중복이나 통계 기준 변경은 다른 자료에 영향을 주지 않는다', () => {
  const result = parseTrends({ items: [price, price, company] });
  expect(result.charts).toEqual([]);
  expect(result.earnings).toHaveLength(1);
  expect(parseTrends({ items: [{ ...price, unit: '원' }] }).charts).toEqual([]);
  expect(parseTrends({ items: [{ ...company, title: '다른 기업' }] }).earnings).toEqual([]);
  expect(parseTrends(null)).toEqual({ charts: [], earnings: [], years: [] });
});
