/** 미리 확보한 서울경제 1면 1600px 사본. 같은 날짜는 주제 간에 공유한다. */
export function editionUrl(date: string) {
  return `/timemachine/editions/${date.replaceAll('-', '')}.webp`;
}
