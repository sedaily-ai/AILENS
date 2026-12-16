'use client';

import { ChatPage, httpChatClient } from '@/features/chat';
import { GlanceRecap, MomentRecap } from '@/features/onboarding';

// 대화 화면이 홈 투표판과 같은 그림(하루 시계·형태 카드)을 쓰도록 app 계층에서 이어 붙인다(feature끼리는 직접 import하지 않는다).
export function ChatRoute() {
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
