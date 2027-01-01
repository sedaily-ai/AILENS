import { homeDayCards } from '@/widgets/TimemachinePage/journey/archiveSource';

export const dynamic = 'force-dynamic';

/** 홈의 카드뉴스·이야기 두 칸. 보관된 홈 화면의 날짜가 지났을 때 브라우저가 오늘 것으로 다시 받는다. */
export async function GET() {
  return Response.json(await homeDayCards(), { headers: { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' } });
}
