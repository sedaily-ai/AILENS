import type { Metadata } from 'next';
import { JourneyHome } from '@/widgets/TimemachinePage/journey/JourneyHome';
import { kstTodayStr } from '@/shared/lib/date/date';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '그때 그 시절 | 서울경제 타임머신',
  description: '20년 전 오늘의 신문과 카드뉴스, 주제별 이야기로 그 시절의 신문 기사를 만나 보세요.',
  alternates: { canonical: `${SITE_URL}/timemachine/memories` },
};

// '20년 전 오늘'이 날마다 바뀐다. 자정 직후에 남은 화면은 브라우저가 오늘 날짜로 바로잡는다.
export const revalidate = 300;

export default function Page() {
  return <JourneyHome today={kstTodayStr()} />;
}
