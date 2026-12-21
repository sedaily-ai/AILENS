'use client';

import { useEffect, useState } from 'react';
import { fetchCmsPosts } from '@/shared/lib/api/cmsPostsApi';
import { CAST, homePitchOf, portraitOf } from '@/features/character-chat';
import { MomentPicker } from '@/features/onboarding';
import type { AskAs, ToneOption } from '@/features/onboarding';
import { CharacterPicker } from './CharacterPicker';

// 홈 소개 영역 — 캐릭터 선택 상태를 들고 질문창(onboarding)과 캐릭터 선택 버튼(character-chat)을 이어 준다.
// 두 feature 는 서로 import 할 수 없어서 이 위젯이 조립한다.
// 말투 질문 — 고른 말투에 맞는 캐릭터를 추천한다(열린 캐릭터만). 문구는 초안이라 편집팀 확인이 필요하다.
const TONES: { id: string; editor: string; label: string; hint: string }[] = [
  { id: 'num', editor: 'mincheol', label: '숫자로 딱', hint: '감정은 빼고, 숫자만 볼게요' },
  { id: 'story', editor: 'haeun', label: '사람 이야기로', hint: '기사 말고, 사람 얘기 해볼까요?' },
  { id: 'todo', editor: 'junseo', label: '할 일만 쏙쏙', hint: '그래서 뭘 해야 하는지 알려드림' },
  { id: 'kind', editor: 'soyul', label: '쉽고 다정하게', hint: '어려운 건 제가 대신 알아봤어요' },
];

export function HomeIntro({ formatHref }: { formatHref?: (i: number) => string }) {
  const [sel, setSel] = useState<string | null>(null);
  // 투표 '그림과 사진' 카드에 쓸 오늘 웹툰 컷(최신 3편의 표지 컷). 실패하면 사물 그림으로 남는다.
  const [cuts, setCuts] = useState<string[]>([]);
  useEffect(() => {
    let off = false;
    fetchCmsPosts('webtoon', undefined, 3).then((ps) => {
      if (!off) setCuts(ps.map((p) => p.cover_image_url).filter((u): u is string => typeof u === 'string' && u.startsWith('https://')));
    });
    return () => { off = true; };
  }, []);
  const c = sel ? CAST.find((x) => x.id === sel) : undefined;
  const askAs: AskAs | undefined = c ? { id: c.id, nickname: c.nickname, image: portraitOf(c.id) ?? c.image, ...homePitchOf(c.id) } : undefined;
  const tones: ToneOption[] = TONES.flatMap((t) => {
    const m = CAST.find((x) => x.id === t.editor);
    if (!m || m.soon) return [];
    const pitch = homePitchOf(m.id);
    return [{ id: t.id, label: t.label, hint: t.hint, hook: pitch.hook, bg: m.tone.bg, voice: m.voice, pick: { id: m.id, nickname: m.nickname, image: portraitOf(m.id) ?? m.image, greet: pitch.greet, chips: pitch.chips } }];
  });
  return <MomentPicker comicCuts={cuts} formatHref={formatHref} askAs={askAs} tones={tones} onToneChange={(a) => { if (a) setSel(a.id); }} composerLead={<CharacterPicker selected={sel} onSelect={setSel} />} />;
}
