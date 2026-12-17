'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ChatPage, httpChatClient } from '@/features/chat';
import { GlanceRecap, MomentRecap } from '@/features/onboarding';
import { useAuth } from '@/features/auth';
import { rememberReturnTo } from '@/shared/lib/auth/returnTo';

// 대화 화면이 홈 투표판과 같은 그림(하루 시계·형태 카드)을 쓰도록 app 계층에서 이어 붙인다(feature끼리는 직접 import하지 않는다).
// 대화는 로그인한 사용자만 쓴다(서버도 같은 기준으로 막는다). 로그인하지 않았으면 로그인 화면으로 보내고,
// 로그인하면 지금 주소(홈에서 넘어온 투표 결과와 질문 ?q= 포함)로 돌아와 그대로 이어진다.
export function ChatRoute() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    rememberReturnTo(window.location.pathname + window.location.search);
    router.replace('/login');
  }, [isLoading, isAuthenticated, router]);

  // 로그인 여부가 정해지기 전과 이동하는 동안은 대화 화면을 그리지 않는다(질문이 먼저 나가는 것을 막는다).
  if (isLoading || !isAuthenticated) return <div style={{ minHeight: '60vh' }} aria-busy="true" />;

  return (
    <ChatPage
      // 백엔드 연결을 켠 환경(NEXT_PUBLIC_LENS_CHAT=live)에서만 실제 응답을 쓰고, 기본은 고정 시안이다.
      client={process.env.NEXT_PUBLIC_LENS_CHAT === 'live' ? httpChatClient : undefined}
      renderChart={(c, onPick) =>
        c.kind === 'moments' ? (
          <MomentRecap activeIndex={c.active} values={c.values} total={c.total} onPick={onPick} />
        ) : (
          <GlanceRecap activeIndex={c.active} values={c.values} total={c.total} onPick={onPick} />
        )
      }
    />
  );
}
