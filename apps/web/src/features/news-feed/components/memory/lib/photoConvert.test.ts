import { describe, expect, it } from 'vitest';
import { MAX_PHOTO_BYTES, atkinson, contrast, halftoneDots, toGray, validatePhoto } from './photoConvert';

describe('validatePhoto', () => {
  it('JPG·PNG 10MB 이하만 받는다', () => {
    expect(validatePhoto({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validatePhoto({ type: 'image/png', size: MAX_PHOTO_BYTES })).toBeNull();
    expect(validatePhoto({ type: 'image/gif', size: 1000 })).toMatch(/JPG|PNG/);
    expect(validatePhoto({ type: 'image/png', size: MAX_PHOTO_BYTES + 1 })).toMatch(/10MB/);
  });
});

describe('toGray / contrast', () => {
  it('RGBA를 밝기로 바꾸고, 투명한 곳은 흰색으로 본다', () => {
    const gray = toGray(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0]));
    expect([...gray]).toEqual([0, 255, 255]);
  });
  it('대비를 키우면 어두운 쪽은 더 어두워지고 밝은 쪽은 더 밝아진다', () => {
    expect([...contrast(new Uint8ClampedArray([64, 128, 192]), 1.5)]).toEqual([32, 128, 224]);
  });
});

describe('atkinson', () => {
  it('완전히 흰 그림은 점이 없고 완전히 검은 그림은 모두 점이다', () => {
    expect(atkinson(new Uint8ClampedArray(16).fill(255), 4, 4).every(bit => bit === 0)).toBe(true);
    expect(atkinson(new Uint8ClampedArray(16).fill(0), 4, 4).every(bit => bit === 1)).toBe(true);
  });
  it('중간 회색은 점과 빈칸이 섞이고, 어두울수록 점이 많다', () => {
    const count = (level: number) => atkinson(new Uint8ClampedArray(400).fill(level), 20, 20).reduce((sum, bit) => sum + bit, 0);
    expect(count(128)).toBeGreaterThan(0);
    expect(count(128)).toBeLessThan(400);
    expect(count(60)).toBeGreaterThan(count(200));
  });
  it('같은 입력이면 늘 같은 결과', () => {
    const gray = Uint8ClampedArray.from({ length: 100 }, (_, i) => (i * 37) % 256);
    expect([...atkinson(gray, 10, 10)]).toEqual([...atkinson(gray, 10, 10)]);
  });
});

describe('halftoneDots', () => {
  it('어두운 칸일수록 점이 크고, 흰 칸에는 점이 없다', () => {
    const gray = new Uint8ClampedArray(16 * 8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) gray[y * 16 + x] = x < 8 ? 40 : 255;
    const dots = halftoneDots(gray, 16, 8, 8);
    expect(dots).toHaveLength(1);
    expect(dots[0].x).toBe(4);
    const lighter = new Uint8ClampedArray(64).fill(160);
    expect(halftoneDots(lighter, 8, 8, 8)[0].r).toBeLessThan(dots[0].r);
  });
});
