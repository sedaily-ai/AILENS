import type { Metadata } from 'next';
import { YearEndTaxScroll } from '@/features/story';

export const metadata: Metadata = {
  title: '연말정산은 4년째 어디를 보고 있을까 — AI LENS 인터랙티브',
  robots: { index: false },
};

export default function Page() {
  return <YearEndTaxScroll />;
}
