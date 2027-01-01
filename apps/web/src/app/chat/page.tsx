import type { Metadata } from 'next';
import { ChatRoute } from './ChatRoute';
import { SkyBackdrop } from '@/features/onboarding';

export const metadata: Metadata = {
  title: '대화',
  description: 'LENS 뉴스 대화 — 기사 근거와 함께 질문에 답해 드려요.',
  alternates: { canonical: '/chat' },
  robots: { index: false }, // 데모 단계 — 색인 대상 아님
};

export default function ChatRoutePage() {
  // 홈과 같은 하늘 위에서 대화가 이어지도록 배경을 깐다(isolate: 하늘이 이 박스 배경 위, 내용 아래).
  return (
    <div className="isolate min-h-dvh bg-[#f3f2ee]">
      <SkyBackdrop />
      <ChatRoute />
    </div>
  );
}
