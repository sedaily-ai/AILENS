import { articleFormats } from '../src/features/article/formats.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { headlineForScreen, mediaClock, videoRatio, visualFormat } from '../src/lib/format.ts';

test('이미지가 없으면 준비 중, 한 장은 카드뉴스, 여러 장은 웹툰이다', () => {
  assert.equal(visualFormat(0).amount, '준비 중');
  assert.deepEqual(visualFormat(1), { name: '카드뉴스', amount: '1장' });
  assert.deepEqual(visualFormat(8), { name: '웹툰', amount: '8컷' });
});

test('모든 재생 화면에서 초를 분 단위로 넘긴다', () => {
  assert.equal(mediaClock(39.9), '0:39');
  assert.equal(mediaClock(60), '1:00');
  assert.equal(mediaClock(61), '1:01');
  for (const value of [-1, NaN, Infinity]) assert.equal(mediaClock(value), '0:00');
});

test('세로 모의고사와 기존 가로 영상은 각각의 화면 비율을 유지한다', () => {
  assert.equal(videoRatio({ width: 1080, height: 1920 }), 9 / 16);
  assert.equal(videoRatio({ width: 1920, height: 1080 }), 16 / 9);
  assert.equal(videoRatio({ width: 720, height: 720 }), 1);
  for (const size of [undefined, null, { width: 0, height: 720 }, { width: 720, height: 0 }]) {
    assert.equal(videoRatio(size), 16 / 9);
  }
});

test('홈 형식은 없는 탭을 건너뛰고 상세 화면의 번호를 유지한다', () => {
  const buttons = articleFormats([{ label: '영상' }, { label: '레터' }, { label: '웹툰', images: [{}] }]);
  assert.deepEqual(buttons.map(({ index, name }) => [index, name]), [[0, '읽기'], [1, '카드뉴스'], [3, '영상']]);
});

test('목록에 컷 수가 빠진 경우와 기존 여러 컷 웹툰을 구분한다', () => {
  assert.equal(articleFormats([{ label: '웹툰' }])[0].name, '카드·웹툰');
  assert.equal(articleFormats([{ label: '웹툰', images: [{}, {}] }])[0].name, '웹툰');
  assert.deepEqual(articleFormats([]), []);
});

test('제목은 짧은 한글 어절만 묶고 숫자와 긴 단어는 유지한다', () => {
  assert.equal(headlineForScreen('전기료 3%'), '전\u2060기\u2060료 3%');
  assert.equal(headlineForScreen('가나다라마바사아자'), '가나다라마바사아자');
});

import { articleSummary } from '../src/features/article/articleSummary.ts';

test('기사 요약은 레터 첫 문장을 우선하고 제목과 본문 목록을 반복하지 않는다', () => {
  const article = { headline: '제목', context: '■ 배경', lenses: [
    { label: '영상', bullets: ['영상 요약'] },
    { label: '레터', paragraphs: ['본문'], bullets: [' ', '핵심'] },
  ] };
  assert.equal(articleSummary(article), '핵심');
  assert.equal(articleSummary({ ...article, headline: '핵심' }), null);
  assert.equal(articleSummary({ ...article, lenses: [] }), '배경');
  article.lenses[1].paragraphs = [];
  assert.equal(articleSummary(article), null);
});
