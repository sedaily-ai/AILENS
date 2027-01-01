import type { Curation } from './curations';

export type Theme = {
  ink: string;
  paper: string;
  label: string;
  scene?: string;
  tile?: number;
  club?: string;
};
const themes: Record<string, Theme> = {
  'cur-seoul': { ink: '#096581', paper: '#fffcf7', label: '서울의 물길' },
  'cur-movies': { ink: '#842326', paper: '#fff6e6', label: '상영표', scene: 'cinema' },
  'cur-drama': { ink: '#204e50', paper: '#fff1dd', label: '방송 편성표', scene: 'living-room' },
  'cur-baseball': { ink: '#125446', paper: '#f4f8ec', label: '경기 기록', scene: 'ballpark' },
  'cur-christmas': { ink: '#93302b', paper: '#fff9ec', label: '성탄 전야', scene: 'christmas-seoul' },
  'cur-car': { ink: '#105854', paper: '#fff5d9', label: '자동차 연감', scene: 'car' },
  'cur-ai': { ink: '#473877', paper: '#f4f1ff', label: 'AI 연표', tile: 3 },
  'cur-snack': { ink: '#9e2543', paper: '#fff3cc', label: '과자 진열대', tile: 4 },
  'cur-seollal': { ink: '#254972', paper: '#f9f4e3', label: '설 연휴', tile: 5 },
  'cur-chuseok': { ink: '#8a3b20', paper: '#fff3df', label: '한가위', tile: 6 },
  'cur-books': { ink: '#664028', paper: '#faf5e7', label: '서가 목록', tile: 8 },
  'cur-baduk': { ink: '#243938', paper: '#f6e5c3', label: '대국 기록', tile: 11 },
  'cur-ramen': { ink: '#a02e19', paper: '#fff6e2', label: '라면 연표', scene: 'ramen' },
  'cur-busan': { ink: '#0a5675', paper: '#edf8ff', label: '부산의 풍경', tile: 13 },
};
const clubs: Record<string, [string, string]> = {
  kia: ['KIA', '#ad1736'],
  samsung: ['SAMSUNG', '#1251aa'],
  doosan: ['DOOSAN', '#212842'],
  lg: ['LG', '#981443'],
  lotte: ['LOTTE', '#153351'],
  ssg: ['SSG', '#ad2136'],
  hanwha: ['HANWHA', '#b44311'],
};

/** 지도·구장·극장처럼 그림에서 골라 여는 화면이면 참. 아니면 글을 위에서 아래로 이어 읽는다. */
export function opensAsScene(item: Curation): boolean {
  const { scene } = topicTheme(item);
  return item.id === 'cur-seoul' || (!!scene && scene !== 'christmas-seoul');
}

export function topicTheme(item: Curation): Theme {
  const team = item.team && clubs[item.team];
  return team ? { ...themes['cur-baseball'], ink: team[1], club: team[0] } : themes[item.id];
}
