import type { Metadata } from 'next';
import { JourneyHome } from '@/widgets/TimemachinePage/journey/JourneyHome';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '타임머신 | AI LENS',
  description: '창간호부터 시대별 서울경제 1면을 펼쳐 보고 나만의 기념일을 찾아보세요.',
  alternates: { canonical: `${SITE_URL}/timemachine` },
};

export default function Page() {
  return <JourneyHome />;
}
