/** 타임머신 화면 주소. 입력은 기존 /timemachine 탭이 그대로 맡는다. */
export const MEMORY_PATHS = {
  maker: '/timemachine',
  result: '/timemachine/result',
  collections: '/timemachine/collections',
  /** 내 보관함(마이페이지). 옛 /timemachine/drawer 는 여기로 넘어간다. */
  drawer: '/timemachine/my',
  /** 그날의 거리(2009.11.28 큐레이션 1날짜). */
  street: '/street',
} as const;
