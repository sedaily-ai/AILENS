'use client';

import { useState } from 'react';
import { stripMarks } from '@ailens/domain';
import { Marked } from '../article/Marked';

type Quiz = { question: string; choices: [string, string]; correct: 0 | 1; answer: string };
type Episode = { title: string; subtitle: string; effects: string[]; quiz: Quiz };

export function isPenguinEpisode(value: unknown): value is Episode {
  if (!value || typeof value !== 'object') return false;
  const { title, subtitle, effects, quiz } = value as Partial<Episode>;
  const hasText = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  return hasText(title) && hasText(subtitle) && Array.isArray(effects) && effects.length === 8 &&
    effects.every((s) => typeof s === 'string' && s.length <= 5) &&
    !!quiz && hasText(quiz.question) && hasText(quiz.answer) &&
    Array.isArray(quiz.choices) && quiz.choices.length === 2 && quiz.choices.every(hasText) &&
    quiz.choices[0] !== quiz.choices[1] && (quiz.correct === 0 || quiz.correct === 1);
}

export function PenguinQuiz({ quiz }: { quiz: Quiz }) {
  const [selected, choose] = useState<number | null>(null);
  return (
    <section className="penguin-quiz" aria-label="펭귄과 함께 푸는 퀴즈">
      <strong>잠깐, 펭귄에게 알려 주세요</strong>
      <h3>{stripMarks(quiz.question)}</h3>
      {quiz.choices.map((choice, i) => (
        <button key={choice} type="button" aria-pressed={selected === i} onClick={() => choose(i)}>
          <Marked text={choice} />
        </button>
      ))}
      <div role="status">
        {selected !== null && (
          <p><strong>{selected === quiz.correct ? '정답이에요!' : '다시 생각해 볼까요?'}</strong> <Marked text={quiz.answer} /></p>
        )}
      </div>
    </section>
  );
}
