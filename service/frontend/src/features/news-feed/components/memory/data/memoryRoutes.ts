/** 타임머신 화면 주소. 입력은 기존 /timemachine 탭이 그대로 맡는다. */
export const MEMORY_PATHS = {
  maker: '/timemachine',
  result: '/timemachine/result',
  collections: '/timemachine/collections',
  drawer: '/timemachine/drawer',
  /** 그날의 거리(2009.11.28 큐레이션 1날짜). */
  street: '/street',
} as const;
