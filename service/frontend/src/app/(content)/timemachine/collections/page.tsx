import type { Metadata } from 'next';
import { MemoryCollectionsPage } from '@/widgets/TimemachinePage';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '사람들의 컬렉션 | 서울경제 타임머신',
  description: '사람들의 소중한 순간이 담긴 신문과 영수증. 서울경제가 고른 기록 서랍을 열어 보세요.',
  alternates: { canonical: `${SITE_URL}/timemachine/collections` },
};

export default function Page() {
  return <MemoryCollectionsPage />;
}
