import { expect, test } from 'vitest';
import { pageNumbers } from './pageNumbers';

test('페이지 번호는 다섯 개씩 묶어 보여 준다', () => {
  expect(pageNumbers(0, 386)).toEqual([0, 1, 2, 3, 4]);
  expect(pageNumbers(4, 386)).toEqual([0, 1, 2, 3, 4]);
  expect(pageNumbers(5, 386)).toEqual([5, 6, 7, 8, 9]);
  expect(pageNumbers(385, 386)).toEqual([385]);
  expect(pageNumbers(1, 2)).toEqual([0, 1]);
  expect(pageNumbers(0, 0)).toEqual([]);
});
