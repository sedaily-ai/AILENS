import type { MomentId } from './moments';

/** 시각(0~23시)에 맞는 하늘 — 아침 5~11시, 점심 11~17시, 노을 17~20시, 밤 20~5시. */
export function skyAtHour(hour: number): MomentId {
  if (hour < 5 || hour >= 20) return 'bed';
  if (hour < 11) return 'walk';
  return hour < 17 ? 'lunch' : 'commute-home';
}
