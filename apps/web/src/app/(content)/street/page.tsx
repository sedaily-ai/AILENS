import type { Metadata } from 'next';
import { StreetPage } from '@/widgets/TimemachinePage';
import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '2009.11.28 그날의 거리 | 서울경제 타임머신',
  description: '2009년 11월 28일 명동 거리를 걸으며 그날의 기사와 추억을 모으는 현장 스탬프.',
  alternates: { canonical: `${SITE_URL}/street` },
};

export default function Page() {
  return <StreetPage />;
}
