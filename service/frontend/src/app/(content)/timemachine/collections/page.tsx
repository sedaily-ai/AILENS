import type { Metadata } from 'next';
import { MemoryCollectionsPage } from '@/widgets/TimemachinePage';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '주제로 읽는 시간 | 서울경제 타임머신',
  description: '크리스마스와 명절, 도시와 자동차의 변화를 서울경제 신문 1면으로 만나보세요.',
  alternates: { canonical: `${SITE_URL}/timemachine/collections` },
};

export default function Page() {
  return <MemoryCollectionsPage />;
}
