import { AgenticHome, toStoryCards } from "@/widgets/AgenticHome";
import { fetchLensPosts } from "@/shared/lib/api/cmsPostsApi";

// 리뉴얼(feat/lens-agentic-renewal) 새 홈 — "뉴스 + 세상의 이야기". 기사 목록을 훑는 화면이 아니라
// 묻고(대화 입구), 오늘의 기사를 여러 겹(뉴스·맥락·데이터·이야기·나에게)으로 여는 화면이다. 기존 홈은 /classic.
// 서버에서 최신 lens 30건만 가져온다(기존 홈과 같은 캐시 키 lens:30은 없지만 같은 태그 posts:lens로 무효화된다).
export default async function HomePage() {
  const posts = await fetchLensPosts(30);
  return <AgenticHome stories={toStoryCards(posts, 6)} />;
}
