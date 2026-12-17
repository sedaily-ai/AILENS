import type { Metadata } from 'next';
import { YearEndTaxStory } from '@/features/story';

export const metadata: Metadata = {
  title: '올해 연말정산, 챙길 게 늘었다 — AI LENS 이야기',
  robots: { index: false },
};

export default function Page() {
  return <YearEndTaxStory />;
}
