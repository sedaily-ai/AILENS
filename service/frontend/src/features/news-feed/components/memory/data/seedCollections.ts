/**
 * 시드 컬렉션 10개 — 런칭 초기에 '사람들의 컬렉션'이 비어 보이지 않게 서울경제가 큐레이션해 둔 기록(스펙 3.3).
 * 목업 단계: 닉네임·레벨·수집 장수는 화면 구성을 보여 주는 예시 값이고 실제 사용자 기록이 아니다. 시드는 내 레벨 계산에 넣지 않는다.
 * 헤드라인은 서울경제 기사 제목이 아니라 그날 일어난 일의 이름이다. 1면 톱기사 3건은 서랍을 열 때 아카이브에서 실제로 불러온다.
 * 날짜는 PR #333 스펙 3.3과 같다. 이 날짜들의 1면 톱기사가 실제로 있는지는 구현 전 실사 대상이다(스펙 8-3).
 */
export interface SeedCollection {
  id: string;
  date: string;
  /** 덱 커버 1면의 헤드라인. */
  headline: string;
  /** 기억 한 줄 메모 — 그날 일어난 일을 한 줄로. */
  memo: string;
  /** 큐레이션 표시용 익명 핸들(예시). */
  nickname: string;
  level: 1 | 2 | 3;
  count: number;
  /** '나도 그날 기억나요' 공감 스탬프 수(예시 값). 내가 누르면 1이 더해진다. */
  empathy: number;
}

export const SEED_COLLECTIONS: readonly SeedCollection[] = [
  { id: 'imf', date: '1997-12-03', headline: 'IMF 협상 타결', memo: '정부가 IMF와 구제금융 협상을 타결한 날.', nickname: '겨울나그네', level: 3, count: 12, empathy: 214 },
  { id: 'summit', date: '2000-06-13', headline: '남북정상회담', memo: '평양에서 첫 남북정상회담이 열린 날.', nickname: '봄바람', level: 1, count: 3, empathy: 86 },
  { id: 'worldcup', date: '2002-05-31', headline: '한일 월드컵 개막', memo: '서울에서 월드컵 개막전이 열린 날.', nickname: '붉은악마', level: 3, count: 15, empathy: 431 },
  { id: 'lehman', date: '2008-09-15', headline: '리먼 브러더스 파산', memo: '글로벌 금융위기가 시작된 날.', nickname: '월요일아침', level: 2, count: 7, empathy: 167 },
  { id: 'iphone', date: '2009-11-28', headline: '아이폰 3GS 국내 출시', memo: '스마트폰 시대가 국내에서 본격 열린 날.', nickname: '따뜻한커피', level: 2, count: 8, empathy: 298 },
  { id: 'g20', date: '2010-11-11', headline: 'G20 서울 정상회의', memo: '서울에서 G20 정상회의가 열린 날.', nickname: '가을산책', level: 1, count: 4, empathy: 142 },
  { id: 'alphago', date: '2016-03-09', headline: '알파고·이세돌 1국', memo: '인공지능과 사람의 바둑 대결이 시작된 날.', nickname: '바둑판', level: 2, count: 6, empathy: 189 },
  { id: 'impeach', date: '2017-03-10', headline: '헌재, 대통령 탄핵 인용', memo: '헌법재판소가 탄핵을 인용한 날.', nickname: '봄눈', level: 1, count: 2, empathy: 121 },
  { id: 'pyeongchang', date: '2018-02-09', headline: '평창 동계올림픽 개막', memo: '평창에서 동계올림픽이 개막한 날.', nickname: '눈꽃', level: 2, count: 9, empathy: 263 },
  { id: 'pandemic', date: '2020-03-11', headline: 'WHO 팬데믹 선언', memo: 'WHO가 코로나19를 팬데믹으로 선언한 날.', nickname: '마스크한장', level: 3, count: 11, empathy: 356 },
];
