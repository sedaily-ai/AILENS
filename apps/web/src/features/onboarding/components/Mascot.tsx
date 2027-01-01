'use client';

import type { GlanceId, MomentId } from '../lib/moments';
import { optimizedImageUrl } from '@/shared/lib/media/optimizedImage';

// 마스코트(파란 니트 모자 펭귄). 투명 WebP를 public/mascot에 두고 쓴다 — 포즈 5종(홈 질문 2·결과)과 시간대 장면 4종(홈 질문 1).
// 포즈 5종은 같은 박스로 잘라서 바꿔도 크기와 발 위치가 같다. 가만히 있을 때는 숨 쉬듯 아래 기준으로 살짝 늘었다 줄어든다(움직임 줄이기 설정이면 멈춤).
type Scene = 'walk' | 'lunch' | 'commute' | 'bed';
type Pose = 'idle' | 'read' | 'comic' | 'sound' | 'video' | 'magnifier' | 'hanbok';
export type MascotName = Pose | Scene | `combo-${Scene}-${GlanceId}`;

// 원본 크기(레이아웃 자리 예약용). 조합 16장은 장면마다 비율이 달라 대략값을 쓴다 — 실제 비율은 height 기준으로 따라온다.
const DIM: Partial<Record<MascotName, [number, number]>> = {
  idle: [560, 655],
  read: [560, 655],
  comic: [560, 655],
  sound: [560, 655],
  video: [560, 655],
  magnifier: [690, 655], // idle에 돋보기를 쥐여 준 그림(홈 설문 배너)
  hanbok: [630, 655], // idle에 한복을 입히고 보따리를 메운 그림(홈 서울 배너)
  walk: [480, 530],
  lunch: [480, 646],
  commute: [480, 731],
  bed: [480, 544],
};

const SCENE_OF: Record<MomentId, Scene> = { walk: 'walk', lunch: 'lunch', 'commute-home': 'commute', bed: 'bed' };

/** 고른 시간대와 형태에 맞는 펭귄 — 둘 다 고르면 그 시간대에 그 일을 하는 조합 그림, 하나만 고르면 장면 또는 포즈, 아무것도 없으면 기본 포즈. */
export function mascotFor(m: MomentId | null, g: GlanceId | null): MascotName {
  if (m && g) return `combo-${SCENE_OF[m]}-${g}`;
  if (m) return SCENE_OF[m];
  if (g) return POSE_OF_GLANCE[g];
  return 'idle';
}

/** 질문 2에서 고른 형태 → 그 일을 하는 포즈 */
export const POSE_OF_GLANCE: Record<GlanceId, MascotName> = { text: 'read', comic: 'comic', sound: 'sound', video: 'video' };
/** 질문 1에서 고른 시간대 → 그 시간대 장면 */
export const SCENE_OF_MOMENT: Record<MomentId, MascotName> = { walk: 'walk', lunch: 'lunch', 'commute-home': 'commute', bed: 'bed' };

/** height(px)를 기준으로 그린다. 너비는 원본 비율로 따라온다. fetchPriority="low"는 React 19의 SSR 이미지 프리로드를 끄고 낮은 우선순위로 받게 한다(장식용 그림이 첫 화면의 큰 자원과 대역폭을 다투지 않게). */
export function Mascot({ name, height, breathe = true, fetchPriority }: { name: MascotName; height: number; breathe?: boolean; fetchPriority?: 'low' | 'high' }) {
  const [w, h] = DIM[name] ?? [520, 600];
  // 80~132px 높이로 그리는 그림이라 원본(480~560px) 대신 표시 폭×3에 맞는 크기만 받는다.
  const targetWidth = Math.ceil((w / h) * height * 3);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={breathe ? 'mascot mascot-breathe' : 'mascot'} src={optimizedImageUrl(`/mascot/${name}.webp`, targetWidth)} alt="" width={w} height={h} draggable={false} fetchPriority={fetchPriority} style={{ height, width: 'auto', display: 'block', maxWidth: '100%', objectFit: 'contain', userSelect: 'none' }} />
      <style>{`
        .mascot-breathe { transform-origin: 50% 100%; animation: mascot-breathe 3.2s ease-in-out infinite; }
        @keyframes mascot-breathe { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.012, 1.028); } }
        @media (prefers-reduced-motion: reduce) { .mascot-breathe { animation: none; } }
      `}</style>
    </>
  );
}
