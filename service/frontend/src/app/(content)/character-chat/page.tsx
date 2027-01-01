import { Suspense } from 'react';
import type { Metadata } from 'next';
import { fetchLensBySlug, fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { CharacterChatApp, toStories, pickTopics, storyQuestions } from '@/features/character-chat';
import type { EditorStats } from '@/features/character-chat';
import { loadEditorPicks, plainHeadline } from '@/features/news-feed';

export const metadata: Metadata = {
  title: '에디터 톡 — AI 에디터와 오늘 뉴스 이야기하기',
  description: '숫자부터 보는 사람, 사람 이야기를 듣는 사람, 달라지는 것만 짚는 사람. AI가 만든 에디터 캐릭터와 오늘 지면을 기사 근거로 이야기해요.',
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
  // 메인 화면의 에디터 톡 카드와 같은 함수로 골라 두 화면의 문장이 늘 같다.
  const picks = await loadEditorPicks(posts);
  const picked = Object.values(picks).flat().map((p) => p.storyId);
  const listed = toStories(posts, 8, picked);
  const details = await Promise.all(listed.map((s) => fetchLensBySlug(s.id)));
  const stories = listed.map((s, i) => ({ ...s, headline: plainHeadline(s.headline), questions: details[i] ? storyQuestions(details[i]) : [] }));
  const leads = Object.fromEntries(Object.entries(picks).filter(([, list]) => list.length).map(([id, [lead]]) => [id, { storyId: lead.storyId, line: lead.line }]));
  // 화면 상태를 주소 쿼리로 읽는 클라이언트 컴포넌트라 Suspense 경계가 필요하다.
  return <Suspense fallback={null}><CharacterChatApp stories={stories} topics={pickTopics(stories, leads)} picks={picks} stats={stats} /></Suspense>;
}
