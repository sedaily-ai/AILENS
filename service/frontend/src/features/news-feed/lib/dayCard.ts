/** '그 시절 카드 뉴스' 한 장. 20년 전 오늘 기사로 만든 카드를 고른다. */
export type DayCard = { key: string; title: string; date: string; image: string; href: string };
/** 홈 소개 영상 아래 '그 시절 이야기'의 글 한 편. date는 글이 다룬 신문 날짜. */
export type StoryLink = { title: string; href: string; date: string };
/** 주제 하나가 한 칸이다. 맨 위 글만 사진과 첫 문장을 함께 보여 준다. */
export type StoryColumn = { id: string; category: string; image: string; excerpt: string; lead: StoryLink; more: StoryLink[] };
/** 홈에서 날마다 바뀌는 것들. 생일 신문 아래 두 칸과 그 아래 이야기 칸. day는 20년 전 오늘. */
export type DayCards = { day: string; card: DayCard | null; columns: StoryColumn[] };

/** 카드 위에 붙는 말. 그날 기사가 없으면 가까운 날의 카드가 오므로 '오늘'이라고 하지 않는다. */
export function dayCardLabel(date: string, day: string): string {
  if (date === day) return '20년 전 오늘';
  return date.slice(0, 4) === day.slice(0, 4) ? '20년 전 이맘때' : '가까운 해의 기록';
}
