import type { Metadata } from 'next';
import { ChatPage } from '@/features/chat';

export const metadata: Metadata = {
  title: '대화',
  description: 'LENS 뉴스 대화 — 기사 근거와 함께 질문에 답해 드려요.',
  alternates: { canonical: '/chat' },
  robots: { index: false }, // 데모 단계 — 색인 대상 아님
};

export default function ChatRoutePage() {
  return <ChatPage />;
}
