import type { Metadata } from 'next';
import { MemoryCollectionsPage } from '@/widgets/TimemachinePage';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '컬렉션 | 서울경제 타임머신',
  description: '서울의 거리부터 자동차와 야구장까지, 관심 있는 주제를 골라 서울경제의 옛 신문과 광고를 읽어 보세요.',
  alternates: { canonical: `${SITE_URL}/timemachine/collections` },
};

export default function Page() {
  return <MemoryCollectionsPage />;
}
