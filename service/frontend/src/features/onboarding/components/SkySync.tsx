'use client';

import { useEffect } from 'react';
import { MOMENTS } from '../lib/moments';
import { readChoice } from '@/shared/lib/onboardingStorage';

// 홈에서 고른 시간대의 하늘을 다른 화면(기사 상세 등)에서도 이어 쓰게 한다 — 이 기기에 기억한 시간대를 <html data-sky>로 알린다.
// 홈의 MomentPicker가 고르면 SKY_KEY에 적고, 여기서는 그 값(없으면 /start에서 저장된 장면)을 읽기만 한다. 이미 정해져 있으면 건드리지 않는다.
export const SKY_KEY = 'lens-sky';

export function SkySync() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.sky) return;
    let id: string | null | undefined;
    try {
      id = window.localStorage.getItem(SKY_KEY) ?? readChoice()?.moment;
    } catch {
      return;
    }
    if (id && MOMENTS.some((m) => m.id === id)) root.dataset.sky = id;
  }, []);
  return null;
}
