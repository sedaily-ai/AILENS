import type { Metadata } from 'next';
import { fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { CharacterChatApp, toStories } from '@/features/character-chat';

export const metadata: Metadata = {
  title: '캐릭터 챗 — 에디터와 오늘 뉴스 이야기하기 | AI LENS',
  description: '숫자부터 보는 사람, 사람 이야기를 듣는 사람, 달라지는 것만 짚는 사람. 에디터 캐릭터와 오늘 지면을 기사 근거로 이야기해요.',
  robots: { index: false },
};

export default async function CharacterChatPage() {
  const stories = toStories(await fetchLensPosts(100));
  return <CharacterChatApp stories={stories} />;
}
