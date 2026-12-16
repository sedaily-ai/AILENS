'use client';

import { ChatPage } from '@/features/chat';
import { GlanceRecap, MomentRecap } from '@/features/onboarding';

// 대화 화면이 홈 투표판과 같은 그림(하루 시계·형태 카드)을 쓰도록 app 계층에서 이어 붙인다(feature끼리는 직접 import하지 않는다).
export function ChatRoute() {
  return (
    <ChatPage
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
