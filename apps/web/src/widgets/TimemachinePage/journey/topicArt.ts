import type { CSSProperties } from 'react';

/** covers.webp(4×4)의 칸 번호. */
const cover = (cell: number): CSSProperties => ({ backgroundPosition: `${(cell % 4) * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%` });
/** 연도별 배경 삽화에서 인물이 있는 쪽을 잘라 쓴다. */
const era = (year: number, position: string, size = 'auto 100%'): CSSProperties => ({
  backgroundImage: `url("/_next/image?url=${encodeURIComponent(`/timemachine/eras/${year}.webp`)}&w=320&q=75")`,
  backgroundSize: size, backgroundPosition: position,
});

const art: Record<string, CSSProperties> = {
  '영화와 비디오': cover(9), '90년대 놀거리': cover(8), '프로야구': cover(7),
  '먹거리': cover(12), '디지털': era(2009, '0% 50%'), '경제': era(1997, '0% 50%'),
  '일상과 문화': cover(10), '교통과 여행': cover(1), '장보기': era(1963, '0% 100%', 'auto 135%'),
  '경기와 응원': era(2002, '0% 50%'), '동네 풍경': cover(2),
};

/** 필터 창의 주제 그림. 새로 생긴 주제는 서울 풍경을 쓴다. */
export const topicArt = (topic: string): CSSProperties => art[topic] ?? cover(2);
