import type { Metadata } from 'next';
import { MemoryResultPage } from '@/widgets/TimemachinePage';

// 내가 만든 1면·영수증은 이 브라우저에만 있다(서버에 없음). 검색에 내지 않는다.
export const metadata: Metadata = {
  title: '나만의 1면 × 추억 영수증 | 서울경제 타임머신',
  description: '내가 고른 날의 서울경제 특별판 1면과 그날의 경제 지표가 찍힌 추억 영수증.',
  robots: { index: false, follow: true },
};

export default function Page() {
  return <MemoryResultPage />;
}
