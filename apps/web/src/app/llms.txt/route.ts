import { fetchCmsPosts, fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { collectTerms } from '@/widgets/WordsPage';
import { guide } from './guide';

export const revalidate = 1800;

export async function GET() {
  const [letters, posts] = await Promise.all([fetchCmsPosts('letters', undefined, 100), fetchLensPosts()]);
  const size = letters.length && posts.length ? collectTerms(letters, posts).length : 0;
  const count = size ? ' ' + size.toLocaleString('ko-KR') + '개' : '';
  const kst = Date.now() + 9 * 3600000;
  const date = (ago: number) => new Date(kst - ago * 86400000).toISOString().slice(0, 10);
  const start = date(7), end = date(1);
  const ids = new Set(posts.filter(p => p.date >= start && p.date <= end).map(p => p.id));
  // 목록이 집계 시작일 이전까지 있는 경우에만 완결된 7일의 수치를 공개한다.
  const volume = posts.some(p => p.date < start) && ids.size
    ? ` ${start}~${end} 지면일 기준 오늘의 시선 ${ids.size}건, 휴간일 포함 하루 평균 ${(ids.size / 7).toFixed(1)}건.` : '';
  return new Response(guide(count, volume), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
