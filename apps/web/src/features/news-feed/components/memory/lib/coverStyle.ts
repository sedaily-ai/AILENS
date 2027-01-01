import type { CSSProperties } from 'react';
import { TEAMS, type Curation } from '../data/curations';

// covers.webp의 4×4 인쇄 순서. 구단은 글러브와 응원석 표지를 나눠 쓴다.
export const covers: Record<string, number> = {
  'cur-christmas': 0, 'cur-car': 1, 'cur-seoul': 2, 'cur-ai': 3,
  'cur-snack': 4, 'cur-seollal': 5, 'cur-chuseok': 6, 'cur-baseball': 7,
  'cur-books': 8, 'cur-movies': 9, 'cur-drama': 10, 'cur-baduk': 11,
  'cur-ramen': 12, 'cur-busan': 13,
};
const spreads = ['cur-movies', 'cur-drama', 'cur-baseball', 'cur-seoul'];

/** 크게 보여 줄 때 쓰는 펼침 그림의 순서. 없으면 -1. */
export const spreadOf = (item: Curation) => spreads.indexOf(item.id);

/** 이야기 표지를 배경 그림으로 까는 스타일. */
export function coverStyle(item: Curation, featured = false): CSSProperties {
  const spread = featured ? spreadOf(item) : -1;
  const index = spread >= 0 ? spread : covers[item.id] ?? (14 + Math.max(0, TEAMS.findIndex(t => t.id === item.team)) % 2);
  const columns = spread >= 0 ? 2 : 4;
  // 인접한 표지의 가장자리 1%가 노출되지 않도록 각 칸 안쪽을 쓴다.
  const position = (cell: number, scale: number) => (scale * (cell + .5) - 50) / (scale * columns - 100) * 100;
  const height = featured && spread < 0 ? 204 : 102;
  return {
    backgroundImage: `url(/timemachine/${spread >= 0 ? 'features' : 'covers'}.webp)`,
    backgroundSize: `${102 * columns}% ${height * columns}%`,
    backgroundPosition: `${position(index % columns, 102)}% ${position(Math.floor(index / columns), height)}%`,
  };
}
