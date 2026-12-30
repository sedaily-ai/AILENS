export const PAGE_GROUP = 5;

/** 현재 페이지가 속한 다섯 개 묶음(1~5, 6~10 …). 0부터 센다. */
export function pageNumbers(page: number, count: number) {
  const start = Math.floor(page / PAGE_GROUP) * PAGE_GROUP;
  return Array.from({ length: Math.max(0, Math.min(PAGE_GROUP, count - start)) }, (_, i) => start + i);
}
