import type { ChatStory } from '../types';

export interface Msg {
  role: 'user' | 'editor';
  text: string;
  evidence?: { title: string; date?: string; link?: string }[];
  notice?: string;
  failure?: 'login' | 'retry';
}
export interface Convo { storyId: string; editor: string; at: number; msgs: Msg[]; headline?: string }
export const convoKey = (storyId: string, editor: string) => `${storyId}::${editor}`;

export function readList(key: string): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(ids) ? ids.filter(x => typeof x === 'string') : [];
  } catch { return []; }
}

export function loadConvos(): Record<string, Convo> {
  try {
    const items = JSON.parse(localStorage.getItem('cc-convos') ?? '{}') as Record<string, Convo>;
    return Object.fromEntries(Object.entries(items).filter(([key, c]) =>
      c && typeof c.storyId === 'string' && typeof c.editor === 'string'
      && key === convoKey(c.storyId, c.editor)
      && (c.headline == null || typeof c.headline === 'string') && Array.isArray(c.msgs)
      && c.msgs.every(m => m && typeof m.text === 'string')));
  } catch { return {}; }
}

// 새 지면이 발행돼도 저장한 기사 요약을 다시 볼 수 있게 기존 ID 배열과 함께 보관한다.
export function loadSavedStories(): ChatStory[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem('cc-stories') ?? '[]');
    return Array.isArray(items) ? items.filter(s => typeof s?.id === 'string' && typeof s.headline === 'string'
      && typeof s.deck === 'string' && Array.isArray(s.bullets) && typeof s.mainEditor === 'string') : [];
  } catch { return []; }
}

export function recentHistory(msgs: Msg[]) {
  // 실패한 질문과 로그인 안내가 이후 답변의 근거로 들어가지 않게 한다.
  return msgs.filter((m, i) => !m.failure && m.notice !== '로그인 필요'
    && !(m.role === 'user' && (msgs[i+1]?.failure || msgs[i+1]?.notice === '로그인 필요'))).slice(-6);
}
