import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { TalkHome } from './TalkHome';
import type { ChatStory } from '../types';

const story: ChatStory = {
  id: 'today', category: '경제', headline: '테스트 기사', deck: '요약',
  photo: null, bullets: [], mainEditor: 'haeun',
};
const props = {
  stories: [story], topics: { haeun: { storyId: story.id, line: '한 줄' } },
  likes: ['haeun'], selected: 'haeun',
  onPrepare: vi.fn(), onLike: vi.fn(), onProfile: vi.fn(), onStory: vi.fn(),
  picks: {}, onPick: vi.fn(),
  onStart: vi.fn(), scene: 'spring' as const, onScene: vi.fn(), hasChat: () => false, onSelect: vi.fn(),
};

it('추천 기사로 바로 시작할 수 있고 이미 나눈 대화는 이어갈 수 있다', () => {
  const first = renderToStaticMarkup(createElement(TalkHome, props));
  expect(first).toContain('이야기 고르기');
  expect(first).toContain('엄마가 타는 버스 노선이 바뀐대요');
  expect(first).not.toContain('<textarea');
  expect(first).toContain('하은에게 이 기사 물어보기');
  expect(first).not.toContain('분석가 대화 시작하기');
  expect(first).not.toContain('오늘의 이야기');
  const returning = renderToStaticMarkup(createElement(TalkHome, { ...props, hasChat: () => true }));
  expect(returning).toContain('하은에게 대화 이어가기');
  expect(returning).not.toContain('분석가 소개 보기');
});

it('기사가 없을 때도 소개와 펭귄을 볼 수 있고 질문을 자동으로 보내지 않는다', () => {
  const html = renderToStaticMarkup(createElement(TalkHome, { ...props, stories: [], topics: {} }));
  expect(html).toContain('무슨 얘기부터 해볼까요?');
  expect(html).toContain('이야기꾼 소개 보기');
  expect(html).toContain('길잡이 펭귄');
  expect(html).not.toContain('오늘의 브리핑');
  expect(props.onStart).not.toHaveBeenCalled();
});

it('담당 기사가 없는 에디터를 고르면 다른 기사를 직접 고를 수 있다', () => {
  const html = renderToStaticMarkup(createElement(TalkHome, { ...props, selected: 'junseo' }));
  expect(html).toContain('준서 · 실용주의자 소개 보기');
  expect(html).toContain('함께 읽을 기사');
  expect(html).toContain('준서에게 이 기사 물어보기');
  expect(html).not.toContain('하은과 대화하기');
});

it('메인과 같은 세 문장을 기사 제목과 함께 보이고 이름을 똑같이 쓴다', () => {
  const picks = { haeun: [1, 2, 3].map(n => ({ storyId: 'today', title: `기사 제목 ${n}`, href: `/a#line=${n}`, line: `고른 문장 ${n}` })) };
  const html = renderToStaticMarkup(createElement(TalkHome, { ...props, picks }));
  for (const { title, line, href } of picks.haeun) for (const text of [title, line, href]) expect(html).toContain(text);
  expect(html).toContain('하은 · 이야기꾼');
  expect(html).toContain('AI가 만든 가상 인물이며 답변도 AI가 씁니다.');
});
