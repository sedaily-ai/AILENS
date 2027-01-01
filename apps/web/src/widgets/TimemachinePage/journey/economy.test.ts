import { expect, test } from 'vitest';
import { isEconomy } from './economy';

const economy = (topic: string, subject: string, title: string) => isEconomy({ topic, subject, title });

test('돈·물가·금융·부동산을 다룬 카드는 경제다', () => {
  expect(economy('일상과 문화', '전세', '서울 전셋집이 줄었다')).toBe(true);
  expect(economy('먹거리', '라면', '라면값 올리자 주가 올랐다')).toBe(true);
  expect(economy('동네 풍경', '명동', '명동 임대료 9% 상승')).toBe(true);
  expect(economy('먹거리', '새우깡', '신라면 50원 내린다')).toBe(true);
  expect(economy('일상과 문화', '카메라폰', '카메라폰 부품주 왜 오르나')).toBe(true);
});
test('추억과 상품 소개는 원래 주제에 둔다', () => {
  expect(economy('먹거리', '라면', '감자탕맛 라면 첫선')).toBe(false);
  expect(economy('먹거리', '피자', '피자헛 반값 쿠폰 받는 법')).toBe(false);
  expect(economy('경기와 응원', '박찬호', '박찬호 연봉 얼마')).toBe(false);
  expect(economy('일상과 문화', '손흥민', '손흥민 몸값 8000만 유로')).toBe(false);
});
test('글자만 겹치는 제목은 경제로 보지 않는다', () => {
  for (const title of ['제주가 가장 많았다', '수입맥주가 생수 앞섰다', '여의도광장 공원화 일정은'])
    expect(economy('일상과 문화', '관광', title)).toBe(false);
});
test('소식이 섞인 묶음은 제목까지 본다', () => {
  expect(economy('교통과 여행', '버스 요금', '버스요금 100원 오른 까닭')).toBe(true);
  expect(economy('교통과 여행', '버스 요금', '광주도 쓰는 교통카드')).toBe(false);
});
