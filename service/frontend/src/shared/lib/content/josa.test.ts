import { describe, expect, it } from 'vitest';
import { josa } from './josa';

describe('josa', () => {
  it('와/과', () => {
    expect(josa('펭귄', '와/과')).toBe('펭귄과');
    expect(josa('이야기꾼', '와/과')).toBe('이야기꾼과');
    expect(josa('분석가', '와/과')).toBe('분석가와');
  });
  it('로/으로', () => {
    expect(josa('영상', '로/으로')).toBe('영상으로');
    expect(josa('레터', '로/으로')).toBe('레터로');
    expect(josa('서울', '로/으로')).toBe('서울로');
  });
});
