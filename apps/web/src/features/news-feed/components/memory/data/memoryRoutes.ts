/** 타임머신 화면 주소. 입력은 기존 /timemachine 탭이 그대로 맡는다. */
export const MEMORY_PATHS = {
  maker: '/timemachine',
  memories: '/timemachine/memories',
  result: '/timemachine/result',
  /** 컬렉션은 2026-12-30부터 '그때 그 시절' 화면 아래쪽에 있다. 옛 /timemachine/collections 는 여기로 넘어간다. */
  collections: '/timemachine/memories#collections',
  /** '그때 그 시절' 화면의 카드 목록. */
  cards: '/timemachine/memories#memory-cards',
  /** 내 보관함(마이페이지). 옛 /timemachine/drawer 는 여기로 넘어간다. */
  drawer: '/timemachine/my',
  /** 그날의 거리(2009.11.28 큐레이션 1날짜). */
  street: '/street',
} as const;

/** 외부 미리보기에는 공개 발행일만 전달한다. 기존 #date 주소는 앱 안에서 계속 지원한다. */
export const publicIssuePath = (day: string) => MEMORY_PATHS.result + '/' + day;
