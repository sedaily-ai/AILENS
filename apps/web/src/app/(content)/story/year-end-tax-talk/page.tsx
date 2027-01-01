import type { Metadata } from 'next';
import { YearEndTaxTalk } from '@/features/story';

export const metadata: Metadata = {
  title: '연말정산은 4년째 어디를 보고 있을까 — AI LENS 토크 레터',
  description: '서울경제 보도로 본 4년간의 연말정산 변화를 에디터 대화 형식으로 읽어보세요. 신고 전 해당 귀속연도 국세청 안내를 확인하세요.',
  alternates: { canonical: '/story/year-end-tax-talk' },
};

export default function Page() {
  return <YearEndTaxTalk />;
}
