import { expect, it } from 'vitest';
import type { LetterPanel } from '@/shared/lib/api/cmsPostTypes';
import { validPanel, amountOf } from './letterPanel';

const panel: LetterPanel = { kind: 'amounts', anchor: '리드', title: '지역별 비율', slot: 'intro',
  rows: [['서울','25%'],['부산','5%']] };

it('단위가 달라지거나 문단이 이동·중복되면 비교를 숨긴다', () => {
  expect(validPanel(panel, ['리드'])).toBe(true);
  expect(validPanel(panel, ['도입', '리드'])).toBe(false);
  expect(validPanel(panel, ['리드','리드'])).toBe(false);
  expect(validPanel({...panel, rows: [['서울','25%'],['부산','5억 원']]}, ['리드'])).toBe(false);
  expect(validPanel({...panel, kind: 'outlook'}, ['리드'])).toBe(false);
  expect(validPanel({...panel, kind: 'wafer', rows: []}, ['리드'])).toBe(true);
});

it('쉼표·경계·단위를 검증한다', () => {
  expect(amountOf('4,022억 원')?.amount).toBe(4022);
  for (const v of ['4,02억 원', '2%포인트', '101%', '약 70%', '20개 이상']) expect(amountOf(v)).toBeUndefined();
});
