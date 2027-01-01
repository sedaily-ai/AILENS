import type { Metadata } from 'next';
import { LivingDashboard } from '@/widgets/LivingDashboard/LivingDashboard';

export const metadata: Metadata = {
  title: 'MY LENS · 생활경제',
  description: '서울경제 MY LENS에서 생활경제 지표와 관련 보도를 출처와 기준일별로 확인하세요.',
  alternates: { canonical: '/mylens' },
};

export default function Page() {
  return <LivingDashboard />;
}
