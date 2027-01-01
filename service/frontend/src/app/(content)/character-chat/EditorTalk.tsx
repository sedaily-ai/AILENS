import { Suspense } from 'react';
import Link from 'next/link';
import { lensPath } from '@ailens/domain';
import { ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { fetchLensBySlug, fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { CMS_API_URL } from '@/shared/config/apiClient';
import { CharacterChatApp, toStories, pickTopics, storyQuestions } from '@/features/character-chat';
import type { EditorStats } from '@/features/character-chat';
import { loadEditorPicks, plainHeadline } from '@/features/news-feed';

export const page = {
  path: '/character-chat',
  title: '에디터 톡 — AI 에디터와 오늘 뉴스 이야기하기',
  description: '숫자부터 보는 사람, 사람 이야기를 듣는 사람, 달라지는 것만 짚는 사람. AI가 만든 에디터 캐릭터와 오늘 지면을 기사 근거로 이야기해요.',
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

export default async function EditorTalk({ privateRoom = false }: { privateRoom?: boolean }) {
  const [posts, stats] = await Promise.all([fetchLensPosts(100), fetchStats()]);
  // 메인 화면의 에디터 톡 카드와 같은 함수로 골라 두 화면의 문장이 늘 같다.
  const picks = await loadEditorPicks(posts);
  const picked = Object.values(picks).flat().map((p) => p.storyId);
  const listed = toStories(posts, 8, picked);
  const details = await Promise.all(listed.map((s) => fetchLensBySlug(s.id)));
  const stories = listed.map((s, i) => ({ ...s, headline: plainHeadline(s.headline), questions: details[i] ? storyQuestions(details[i]) : [] }));
  const leads = Object.fromEntries(Object.entries(picks).filter(([, list]) => list.length).map(([id, [lead]]) => [id, { storyId: lead.storyId, line: lead.line }]));
  // 화면 상태를 주소 쿼리로 읽는 클라이언트 컴포넌트라 Suspense 경계가 필요하다.
  const storyIds = new Set(stories.map(s => s.id));
  const headlines = posts.filter(post => storyIds.has(post.id)).slice(0, 8);
  const preview = <article className="mx-auto max-w-3xl px-5 py-10">
    <Link href="/">← LENS 홈</Link>
    <h1 className="my-5 text-3xl font-bold">에디터 톡</h1>
    <p>{page.description} AI가 작성한 답변은 기사 원문과 함께 확인하세요.</p>
    <h2 className="mt-8 text-xl font-bold">대화의 바탕이 된 기사</h2>
    <ul>{headlines.map(post => <li key={post.id} className="py-2">
      <Link href={lensPath(post)}>{post.date}　{plainHeadline(post.headline)}</Link>
    </li>)}</ul>
    <p>대화 기능은 자바스크립트를 켜고 로그인한 뒤 이용할 수 있습니다.</p>
  </article>;
  return <>
    {!privateRoom && <ServiceSchema page={page} />}
    <Suspense fallback={privateRoom ? <p role="status">대화방을 여는 중입니다.</p> : preview}><CharacterChatApp stories={stories} topics={pickTopics(stories, leads)} picks={picks} stats={stats} /></Suspense>
  </>;
}
