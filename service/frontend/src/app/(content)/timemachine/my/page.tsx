import type { Metadata } from 'next';
import { MemoryMyPage } from '@/widgets/TimemachinePage';

// 내 보관함은 이 브라우저에 저장한 기록이라 서버가 그릴 내용이 없다. 검색에 내지 않는다.
export const metadata: Metadata = {
  title: '내 보관함 | 서울경제 타임머신',
  description: '내가 담은 신문 지면과 그날의 기억, 함께한 사람.',
  robots: { index: false, follow: true },
};

export default function Page() {
  return <MemoryMyPage />;
}
