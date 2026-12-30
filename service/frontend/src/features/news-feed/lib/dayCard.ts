import type { CSSProperties } from 'react';

/** '그 시절 카드 뉴스' 한 장. 20년 전 오늘 기사로 만든 카드를 고른다. */
export type DayCard = { key: string; title: string; date: string; image: string; href: string };
/** '그 시절 이야기' 한 편. popular는 실제로 많이 읽힌 순서로 골랐을 때만 참이다. */
export type DayStory = { id: string; title: string; href: string; count: number; cover: CSSProperties; popular: boolean };
/** 홈 생일 신문 아래 두 칸. 둘 다 날마다 바뀐다. day는 20년 전 오늘. */
export type DayCards = { day: string; card: DayCard | null; story: DayStory };

/** 카드 위에 붙는 말. 그날 기사가 없으면 가까운 날의 카드가 오므로 '오늘'이라고 하지 않는다. */
export function dayCardLabel(date: string, day: string): string {
  if (date === day) return '20년 전 오늘';
  return date.slice(0, 4) === day.slice(0, 4) ? '20년 전 이맘때' : '가까운 해의 기록';
}

/** 이야기 위에 붙는 말. 읽은 수로 고른 것이 아니면 인기라고 하지 않는다. */
export const dayStoryLabel = (story: DayStory) => (story.popular ? '요즘 많이 읽는 이야기' : '그 시절 이야기');
