import { describe, expect, it } from 'vitest';
import { reelValue } from './dateReel';

describe('reelValue', () => {
  it('멈춘 자리에는 고른 숫자가 온다', () => {
    expect(reelValue(12, 0, 1, 12)).toBe(12);
  });
  it('도는 동안은 끝을 지나면 처음으로 돌아간다', () => {
    expect(reelValue(12, 1, 1, 12)).toBe(1);
    expect(reelValue(12, 25, 1, 12)).toBe(1);
    expect(reelValue(0, 1, 1, 12)).toBe(1);
  });
  it('멈춘 뒤 범위 밖 이웃은 비운다', () => {
    expect(reelValue(13, 0, 1, 12)).toBeNull();
    expect(reelValue(0, 0, 1, 31)).toBeNull();
  });
});
