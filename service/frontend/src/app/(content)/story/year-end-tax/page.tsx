import type { Metadata } from 'next';
import { YearEndTaxStory } from '@/features/story';

export const metadata: Metadata = {
  title: '올해 연말정산, 챙길 게 늘었다 — AI LENS 이야기',
  description: '2026년 서울경제 보도에 나온 연말정산 공제 항목과 적용 조건을 살펴봅니다. 신고 전 해당 귀속연도 국세청 안내를 확인하세요.',
  alternates: { canonical: '/story/year-end-tax' },
};

export default function Page() {
  return <YearEndTaxStory />;
}
