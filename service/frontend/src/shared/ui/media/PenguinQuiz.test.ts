import { describe, expect, it } from 'vitest';
import { isPenguinEpisode } from './PenguinQuiz';

const episode = {
  title: '빈방이 생길까요?',
  subtitle: '주말 호텔',
  effects: ['딩동', '', '', '', '', '', '', ''],
  quiz: { question: '어느 쪽일까요?', choices: ['가', '나'], correct: 0, answer: '가입니다.' },
};

describe('웹툰 퀴즈', () => {
  it('첫 번째 보기도 정답으로 표시한다', () => {
    expect(isPenguinEpisode(episode)).toBe(true);
  });

  it('기존 글과 불완전한 응답은 기존 갤러리를 유지한다', () => {
    for (const value of [undefined, null, {}, { ...episode, effects: ['딩동'] },
      { ...episode, quiz: { ...episode.quiz, correct: 2 } },
      { ...episode, quiz: { ...episode.quiz, choices: ['가', '가'] } },
      { ...episode, quiz: { ...episode.quiz, answer: {} } }]) {
      expect(isPenguinEpisode(value)).toBe(false);
    }
  });
});
