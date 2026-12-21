'use client';

import { useState } from 'react';
import { CAST, homePitchOf, portraitOf } from '@/features/character-chat';
import { MomentPicker } from '@/features/onboarding';
import type { AskAs } from '@/features/onboarding';
import { CharacterRail } from './CharacterRail';

// 홈 소개 영역 — 캐릭터 선택 상태를 들고 질문창(onboarding)과 얼굴 줄(character-chat)을 이어 준다.
// 두 feature 는 서로 import 할 수 없어서 이 위젯이 조립한다.
export function HomeIntro({ formatHref }: { formatHref?: (i: number) => string }) {
  const [sel, setSel] = useState<string | null>(null);
  const c = sel ? CAST.find((x) => x.id === sel) : undefined;
  const askAs: AskAs | undefined = c ? { id: c.id, nickname: c.nickname, image: portraitOf(c.id) ?? c.image, ...homePitchOf(c.id) } : undefined;
  return (
    <>
      <MomentPicker formatHref={formatHref} askAs={askAs} belowAsk={<CharacterRail selected={sel} onSelect={setSel} />} />
    </>
  );
}
