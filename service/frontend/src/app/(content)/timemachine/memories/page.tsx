import type { Metadata } from 'next';
import { JourneyHome } from '@/widgets/TimemachinePage/journey/JourneyHome';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '그때 그 시절 | 서울경제 타임머신',
  description: '개인 연표와 주제별 카드뉴스로 그 시절의 신문 기사를 만나 보세요.',
  alternates: { canonical: `${SITE_URL}/timemachine/memories` },
};

export default function Page() {
  return <JourneyHome />;
}
