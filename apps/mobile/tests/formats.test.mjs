import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQA } from '../src/features/home/questions.ts';
import { mediaClock, videoRatio, visualFormat } from '../src/lib/format.ts';
import { formatCards } from '../src/features/home/editorVoice.ts';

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

test('상황별 정렬이 바뀌어도 기존 형식 번호는 유지한다', () => {
  for (const moment of ['day', 'commute', 'evening', 'night', 'lunch', 'weekend']) {
    const cards = formatCards(moment).sort((a, b) => a.index - b.index);
    assert.deepEqual(cards.map(c => c.label), ['읽기', '카드·웹툰', '듣기', '영상']);
  }
});

test('세로 모의고사와 기존 가로 영상은 각각의 화면 비율을 유지한다', () => {
  assert.equal(videoRatio({ width: 1080, height: 1920 }), 9 / 16);
  assert.equal(videoRatio({ width: 1920, height: 1080 }), 16 / 9);
  assert.equal(videoRatio({ width: 720, height: 720 }), 1);
  for (const size of [undefined, null, { width: 0, height: 720 }, { width: 720, height: 0 }]) {
    assert.equal(videoRatio(size), 16 / 9);
  }
});

test('기사에 없는 형식을 건너뛰어도 후속 질문 링크는 원래 탭 번호를 사용한다', () => {
  const qa = buildQA({
    id: 'sample', headline: '전기 요금',
    lenses: [
      { label: '웹툰', question: '전기 요금은 왜 달라질까요?', bullets: ['요금은 시간대에 따라 달라집니다.'] },
      { label: '영상' },
    ],
  });
  assert.deepEqual(qa.followUps.map(f => f.index), [1, 3]);
  assert.equal(qa.followUps[0].text, '그림으로 볼까요?');
});
