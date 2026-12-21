export interface Journey {
  id: string;
  title: string;
  cover: string;
  reader?: string;
  days: string[];
  /** 날짜마다 한 줄 설명(days와 같은 순서). */
  notes?: string[];
  /** 서울경제가 엮은 주제 큐레이션이면 뷰어 제목을 주제명으로 쓴다. */
  curated?: boolean;
}

export const journeys: Journey[] = [
  {
    id: 'summer',
    title: '대한민국이 하나 된 여름',
    cover: '2002',
    days: ['2002-05-31', '2002-06-05', '2002-06-19', '2002-06-24', '2002-06-26'],
  },
  {
    id: 'winter',
    title: '겨울을 건너온 우리',
    cover: '2018',
    reader: '눈꽃',
    days: ['1997-12-04', '2009-11-28', '2018-02-09'],
  },
  { id: 'press', title: '서울경제가 다시 나온 아침', cover: '1960', days: ['1960-08-01', '1988-08-01', '2025-08-01'] },
  { id: 'crisis', title: '경제가 흔들리던 날들', cover: '1997', days: ['1997-12-04', '2008-09-16', '2020-03-12'] },
  {
    id: 'stands',
    title: '아빠와 함께한 응원',
    cover: '2018',
    reader: '붉은악마',
    days: ['2002-06-05', '2002-06-19', '2018-02-09'],
  },
  {
    id: 'phone',
    title: '내 손안의 작은 세상',
    cover: '2009',
    reader: '따뜻한커피',
    days: ['2009-11-28', '2016-03-09', '2020-03-12'],
  },
];
