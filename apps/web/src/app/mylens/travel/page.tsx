import { MyLensNav } from '../MyLensNav';
import { yenLetters, record } from './letters';
import { fetchFeed } from '@/features/living-economy/server/feeds';
import { serviceMeta } from '@/shared/lib/seo/meta/servicePage';
import { todayKST, validQuote } from './trip';
import { TravelReport } from './TravelReport';

export const revalidate = 120;
export const metadata = serviceMeta({
  path: '/mylens/travel', title: '일본·한국 여행 리포트 | MY LENS',
  description: '서울경제 MY LENS에서 여행 예산과 환전한 금액을 기준으로 남은 환전 비용과 하루 예산을 계산하고 여행지의 날씨와 교통 정보를 확인하세요.',
});

export default async function TravelPage() {
  const [live, cards] = await Promise.all([fetchFeed('live'), fetchFeed('cards')]);
  const yen = record(record(live).travel).yen;
  const today = todayKST();
  return <>
    <MyLensNav current="#reports" />
    <TravelReport today={today} quote={validQuote(yen, today) ? { now: yen.now, date: yen.date } : null} letters={yenLetters(cards)} />
  </>;
}
