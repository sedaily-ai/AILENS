import { expect, it } from 'vitest';
import { photoCredit } from './photoCredit';

const url = (name: string) => 'https://wimg.sedaily.com/news/cms/2026/12/30/' + name;

it('통신사 사진은 파일 이름으로 출처를 밝힌다', () => {
  expect(photoCredit(url('rcv.YNA.20261230.PYH2026123008000001300_P1.jpg'))).toBe('연합뉴스');
  expect(photoCredit(url('rcv.YNA.20261215.PRU20261215075301009_P1.jpg'))).toBe('로이터연합뉴스');
  expect(photoCredit(url('rcv.NEWSIS.NEWSIS_20261230_P1.jpg'))).toBe('뉴시스');
  expect(photoCredit(url('rcv.NEWS1.NEWS1_20261230_P1.jpg'))).toBe('뉴스1');
});
it('알 수 없으면 서울경제로 단정하지 않는다', () => {
  expect(photoCredit(url('news-p.v1.20261230.9dec1f2f_P1.jpg'))).toBeNull();
  expect(photoCredit(null)).toBeNull();
});
