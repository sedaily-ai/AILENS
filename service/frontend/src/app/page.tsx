import { ChatHome, toStoryCards } from "@/widgets/AgenticHome";
import { fetchLensPosts } from "@/shared/lib/api/cmsPostsApi";

// 리뉴얼(feat/lens-agentic-renewal) 새 홈 — AI 대화 서비스의 첫 화면. 카테고리 메뉴 없이 대화가 중심이다.
// 서버에서는 오늘 기사 한 건만 뽑아 시작 질문("… 쉽게 설명해줘")에 쓴다. 기존 홈은 /classic.
export default async function HomePage() {
  const posts = await fetchLensPosts(30);
  return <ChatHome lead={toStoryCards(posts, 1)[0] ?? null} />;
}
