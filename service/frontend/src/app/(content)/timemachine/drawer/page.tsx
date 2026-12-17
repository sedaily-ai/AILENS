import type { Metadata } from 'next';
import { MemoryDrawerPage } from '@/widgets/TimemachinePage';

// 내 서랍은 이 브라우저에 저장한 기록이라 서버가 그릴 내용이 없다. 검색에 내지 않는다.
export const metadata: Metadata = {
  title: '내 서랍 | 서울경제 타임머신',
  description: '내가 저장한 신문 1면과 추억 영수증, 수집가 레벨.',
  robots: { index: false, follow: true },
};

export default function Page() {
  return <MemoryDrawerPage />;
}
