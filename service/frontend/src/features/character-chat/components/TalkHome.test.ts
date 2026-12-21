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
  saved: [story.id], likes: ['haeun'], selected: 'haeun',
  onLike: vi.fn(), onSave: vi.fn(), onProfile: vi.fn(), onStory: vi.fn(),
  onStart: vi.fn(), hasChat: () => false, onSelect: vi.fn(),
};

it('추천 기사로 바로 시작할 수 있고 이미 나눈 대화는 이어갈 수 있다', () => {
  const first = renderToStaticMarkup(createElement(TalkHome, props));
  expect(first).toContain('이야기꾼 대화 시작하기');
  expect(first).not.toContain('분석가 대화 시작하기');
  expect(first).toContain('테스트 기사 저장');
  const returning = renderToStaticMarkup(createElement(TalkHome, { ...props, hasChat: () => true }));
  expect(returning).toContain('이야기꾼 대화 이어가기');
  expect(returning).not.toContain('분석가 소개 보기');
});

it('기사가 없을 때도 소개와 펭귄을 볼 수 있고 질문을 자동으로 보내지 않는다', () => {
  const html = renderToStaticMarkup(createElement(TalkHome, { ...props, stories: [], topics: {} }));
  expect(html).toContain('새 지면을 준비 중');
  expect(html).toContain('이야기꾼 소개 보기');
  expect(html).toContain('길잡이 펭귄');
  expect(html).not.toContain('class="cc-start"');
  expect(props.onStart).not.toHaveBeenCalled();
});

it('담당 기사가 없는 에디터를 고르면 다른 기사를 직접 고를 수 있다', () => {
  const html = renderToStaticMarkup(createElement(TalkHome, { ...props, selected: 'junseo' }));
  expect(html).toContain('준서 실용주의자 소개 보기');
  expect(html).toContain('기사 고르기');
  expect(html).not.toContain('하은과 대화하기');
});
