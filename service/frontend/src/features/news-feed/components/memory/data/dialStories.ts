import scenes from './annualScenes.json';
import { issues as curated } from './dialIssues';

const earlyPrints = [
  [1961, '새벽을 배달하는 자전거', '새벽 신문을 배달하는 길을 그렸다. 이날 지면 아래에는 은행 건물을 실은 저축 광고가 있다.'],
  [1962, '언덕길에 오른 트럭', '언덕 위 공사장을 그렸다. 신문 하단의 은행 광고는 서울경제 창간 두 돌을 축하한다.'],
  [1963, '수박이 나온 장날', '한여름 시장을 그렸다. 같은 날 지면 아래에는 국민은행 광고가 실렸다.'],
  [1964, '극장에 불이 켜질 무렵', '해 질 무렵의 극장 거리를 상상했다. 그날 신문 하단을 채운 것은 경제학 대사전 광고다.'],
  [1965, '기적이 울리는 승강장', '기차가 들어오는 여름 승강장을 그렸다. 창간 다섯 돌을 맞은 신문에는 경제 좌담이 실렸다.'],
] as const;

export const sources = new Map<number, typeof scenes[number]>(scenes.map(scene => [scene.year, scene]));
for (const [year, title, note] of earlyPrints) {
  sources.set(year, { year, title, note, date: year + '-08-01', source: `창간 ${year - 1960}주년 기념 지면` });
}
export const archiveYears = new Set(scenes.map(scene => scene.year));
for (const [date, tag, title, note] of curated) {
  const year = Number(date.slice(0, 4));
  sources.set(year, { year, date, title, note, source: tag });
}


export function sceneImage(year: number) {
  return '/timemachine/' + (year === 1960 ? 'seoul-1960-street' : 'eras/' + year) + (year === 2017 ? '.webp?v=3' : '.webp?v=2');
}

// 목록 안에서 다음 세 장을 이어 보여 주고, 끝에 닿으면 첫 장으로 돌아온다.
const paths: [string, number[]][] = [
  ['신문이 독자를 만나는 순간', [1960, 1961, 1988, 1999, 2025]],
  ['철길에서 하늘길까지', [1962, 1965, 1966, 1970, 2001, 2004, 2017]],
  ['시장에서 식탁까지', [1963, 1967, 1974, 1977, 1994, 2014]],
  ['화면 앞에 모인 사람들', [1964, 1968, 1969, 1995, 2009, 2010]],
  ['바다와 하늘에 띄운 꿈', [1971, 1975, 2007, 2012, 2022]],
  ['공장의 풍경이 바뀌다', [1972, 1973, 1996, 2023, 2026]],
  ['돈의 흐름이 바꾼 일상', [1976, 1989, 1997, 1998, 2008]],
  ['날씨가 바꾼 도시의 표정', [2011, 1990, 2003, 2005, 2013, 2019]],
  ['다 함께 숨죽인 순간', [2002, 2006, 2016, 2018, 2024]],
  ['사람과 사람 사이의 거리', [2015, 2020, 2021, 1995, 2000]],
  ['멀리 있는 가족에게', [2000, 1995, 1965, 2001]],
];

export function readingPath(year: number) {
  const path = paths.find(([, years]) => years[0] === year)
    ?? paths.find(([, years]) => years.includes(year));
  const [title, years] = path ?? ['기억에 남은 세 날', [1960, 1988, 2002]];
  const start = years.indexOf(year) + 1;
  const stories = [...years, ...years].slice(start, start + 3).flatMap(y => sources.get(y) ?? []);
  return { title, stories };
}
