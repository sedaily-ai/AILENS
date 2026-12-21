import { Suspense } from 'react';
import type { Metadata } from 'next';
import { fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { CharacterChatApp, toStories, pickTopics } from '@/features/character-chat';
import type { EditorStats } from '@/features/character-chat';
import { dayTakesOf } from '@/features/news-feed';

export const metadata: Metadata = {
  title: '캐릭터 챗 — 에디터와 오늘 뉴스 이야기하기 | AI LENS',
  description: '숫자부터 보는 사람, 사람 이야기를 듣는 사람, 달라지는 것만 짚는 사람. 에디터 캐릭터와 오늘 지면을 기사 근거로 이야기해요.',
  robots: { index: false },
};

/** 에디터별 좋아요·대화 수. 집계 API가 없거나 느려도 화면은 그대로 열리게 실패하면 빈 값으로 둔다. */
async function fetchStats(): Promise<EditorStats> {
  try {
    const res = await fetch(`${CMS_API_URL}/api/v2/editor-reactions`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return {};
    const d = (await res.json()) as { counts?: Record<string, { likes: number; chats: number }> };
    return d.counts ?? {};
  } catch {
    return {};
  }
}

export default async function CharacterChatPage() {
  const [posts, stats] = await Promise.all([fetchLensPosts(100), fetchStats()]);
  const stories = toStories(posts);
  // 취향 분류가 있는 에디터 4명은 오늘 사안 전체에서 자기 취향에 맞는 문장을 고르고, 그 문장이 나온 사안이 곧 "지금 이야기 중인 주제"다.
  const takes = dayTakesOf(stories.map((s) => ({ key: s.id, headline: s.headline, sentences: [...s.bullets, s.deck].filter(Boolean) })));
  const picks: Record<string, { storyId: string; line: string }> = {};
  for (const t of takes) if (t.text) picks[t.id] = { storyId: t.key, line: t.text };
  // 화면 상태를 주소 쿼리로 읽는 클라이언트 컴포넌트라 Suspense 경계가 필요하다.
  return <Suspense fallback={null}><CharacterChatApp stories={stories} topics={pickTopics(stories, picks)} stats={stats} /></Suspense>;
}
