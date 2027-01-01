import type { Metadata } from 'next';
import { YearEndTaxScroll } from '@/features/story';

export const metadata: Metadata = {
  title: '연말정산은 4년째 어디를 보고 있을까 — AI LENS 인터랙티브',
  description: '2023년부터 2026년까지 연말정산 공제의 변화를 서울경제 기사와 영수증으로 비교합니다. 신고 전 해당 귀속연도 국세청 안내를 확인하세요.',
  alternates: { canonical: '/story/year-end-tax-scroll' },
};

export default function Page() {
  return <YearEndTaxScroll />;
}
