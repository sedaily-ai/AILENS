import type { Metadata } from 'next';
import { YearEndTaxTalk } from '@/features/story';

export const metadata: Metadata = {
  title: '연말정산은 4년째 어디를 보고 있을까 — AI LENS 토크 레터',
  robots: { index: false },
};

export default function Page() {
  return <YearEndTaxTalk />;
}
