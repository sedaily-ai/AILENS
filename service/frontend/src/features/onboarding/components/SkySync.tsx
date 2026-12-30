'use client';

import { useEffect } from 'react';
import { MOMENTS } from '../lib/moments';
import { skyAtHour } from '../lib/skyClock';
import { readChoice } from '@/shared/lib/onboardingStorage';

// 홈에서 고른 시간대의 하늘을 다른 화면(기사 상세 등)에서도 이어 쓰게 한다 — 이 기기에 기억한 시간대를 <html data-sky>로 알린다.
// 홈의 MomentPicker가 고르면 SKY_KEY에 적고, 여기서는 그 값(없으면 /start에서 저장된 장면)을 읽기만 한다. 이미 정해져 있으면 건드리지 않는다.
// 홈(clock)은 고른 값 대신 방문자 기기의 실제 시각을 따른다(2026-12-30 사용자 결정). 저장하지 않고, 홈을 벗어나면 지워 다른 화면은 원래 규칙대로 둔다.
export const SKY_KEY = 'lens-sky';

export function SkySync({ clock }: { clock?: boolean }) {
  useEffect(() => {
    const root = document.documentElement;
    if (clock) {
      const follow = () => {
        const sky = skyAtHour(new Date().getHours());
        if (root.dataset.sky !== sky) root.dataset.sky = sky;
      };
      follow();
      const timer = window.setInterval(follow, 60_000);
      document.addEventListener('visibilitychange', follow); // 오래 덮어 둔 탭으로 돌아왔을 때 바로 맞춘다
      return () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', follow);
        delete root.dataset.sky;
      };
    }
    if (root.dataset.sky) return;
    let id: string | null | undefined;
    try {
      id = window.localStorage.getItem(SKY_KEY) ?? readChoice()?.moment;
    } catch {
      return;
    }
    if (id && MOMENTS.some((m) => m.id === id)) root.dataset.sky = id;
  }, [clock]);
  return null;
}
