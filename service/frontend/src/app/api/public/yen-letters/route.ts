import { fetchAllLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { yenLetters } from '@/shared/lib/content/yenLetters';

export const dynamic = 'force-dynamic';

export async function GET() {
  const posts = await fetchAllLensPosts();
  // 목록 조회 실패와 편집자가 모든 연결을 해제한 경우를 구분한다.
  if (!posts.length) return new Response(null, {status:503});
  const today = new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  return Response.json(yenLetters(posts,today), {headers:{'Cache-Control':'public, max-age=60'}});
}
