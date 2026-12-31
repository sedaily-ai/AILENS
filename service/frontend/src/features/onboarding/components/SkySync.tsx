'use client';

import { useEffect } from 'react';
import { MOMENTS } from '../lib/moments';
import { skyAtHour, skyNow } from '../lib/skyClock';
import { readChoice } from '@/shared/lib/onboardingStorage';

// 홈에서 고른 시간대의 하늘을 다른 화면(기사 상세 등)에서도 이어 쓰게 한다 — 이 기기에 기억한 시간대를 <html data-sky>로 알린다.
// 홈의 MomentPicker가 고르면 SKY_KEY에 적고, 여기서는 그 값(없으면 /start에서 저장된 장면)을 읽기만 한다. 이미 정해져 있으면 건드리지 않는다.
// 홈(clock)은 고른 값 대신 방문자 기기의 실제 시각을 따른다(2026-12-30 사용자 결정). 저장하지 않고, 홈을 벗어나면 지워 다른 화면은 원래 규칙대로 둔다.
export const SKY_KEY = 'lens-sky';

/** 개발 서버에서만: 주소의 ?sky=demo는 하루를 40초에 돌리고, ?sky=18:00은 그 시각의 하늘을 보여 준다. */
function preview(): (() => Date) | null {
  if (process.env.NODE_ENV === 'production') return null;
  const value = new URLSearchParams(window.location.search).get('sky');
  const at = (minutes: number) => { const d = new Date(); d.setHours(0, 0, minutes * 60, 0); return d; };
  if (value === 'demo') { const start = performance.now() - 10_000; return () => at((((performance.now() - start) / 40_000) % 1) * 1440); }
  const clock = /^(\d{1,2}):(\d{2})$/.exec(value ?? '');
  return clock ? () => at(Number(clock[1]) * 60 + Number(clock[2])) : null;
}

export function SkySync({ clock }: { clock?: boolean }) {
  useEffect(() => {
    const root = document.documentElement;
    if (clock) {
      const fake = preview();
      const names = new Set<string>();
      const put = (name: string, value: string) => { names.add(name); root.style.setProperty(name, value); };
      const follow = () => {
        const now = fake?.() ?? new Date();
        const { vars, sun, moon } = skyNow(now);
        for (const [name, value] of Object.entries(vars)) put(name, value);
        for (const [name, body] of [['sun', sun], ['moon', moon]] as const) {
          put(`--${name}-on`, body ? '1' : '0');
          if (body) { put(`--${name}-x`, body.x.toFixed(4)); put(`--${name}-y`, body.y.toFixed(4)); }
        }
        const sky = skyAtHour(now.getHours());
        if (root.dataset.sky !== sky) root.dataset.sky = sky;
      };
      const demo = fake !== null && window.location.search.includes('sky=demo');
      // 처음에는 색을 곧바로 맞추고 하늘 전체를 서서히 드러낸다. 그다음부터 1분마다 조금씩 옮긴다.
      root.dataset.skyStart = '';
      follow();
      const started = window.setTimeout(() => { if (!demo) delete root.dataset.skyStart; }, 100);
      const timer = window.setInterval(follow, demo ? 50 : 60_000);
      document.addEventListener('visibilitychange', follow); // 오래 덮어 둔 탭으로 돌아왔을 때 바로 맞춘다
      return () => {
        window.clearInterval(timer);
        window.clearTimeout(started);
        for (const name of names) root.style.removeProperty(name);
        delete root.dataset.skyStart;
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
