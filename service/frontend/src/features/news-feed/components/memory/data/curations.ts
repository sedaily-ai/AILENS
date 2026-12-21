import type { Journey } from './journeys';

/**
 * 주제 큐레이션(목업). 날짜는 지면 이미지가 있는 날로 골랐지만, 사건 날짜·설명은 아직 검수 전 예시다.
 * kind: change = 시대 순으로 변화를 본다, yearly = 해마다 돌아오는 같은 날을 비교한다.
 */
export type CurationCategory = 'tech' | 'city' | 'yearly' | 'life' | 'culture';
export interface Curation extends Journey {
  kind: 'change' | 'yearly';
  category: CurationCategory;
  blurb: string;
  /** AI가 찾은 흐름(목업 예시 문장). */
  insight?: string;
  /** 표지 사진(사이트 보유 이미지, 목업). */
  photo?: string;
  /** 취향 고르기에서 이 주제를 끌어올리는 관심사. */
  interest: InterestId;
  /** 구단 주제면 구단, 지역 주제면 지역. */
  team?: TeamId;
  region?: RegionId;
}

export type InterestId = 'car' | 'christmas' | 'books' | 'seoul' | 'baduk' | 'snack' | 'ramen' | 'baseball' | 'movies' | 'drama' | 'ai' | 'holiday';
export const INTERESTS: readonly [InterestId, string][] = [
  ['car', '자동차'], ['christmas', '크리스마스'], ['books', '책'], ['seoul', '서울 풍경'], ['baduk', '바둑'], ['snack', '과자'],
  ['ramen', '라면'], ['baseball', '야구'], ['movies', '영화'], ['drama', '드라마'], ['ai', 'AI'], ['holiday', '명절'],
];
export type RegionId = 'seoul' | 'busan' | 'daegu' | 'gwangju' | 'daejeon' | 'incheon' | 'etc';
export const REGIONS: readonly [RegionId, string][] = [
  ['seoul', '서울'], ['busan', '부산'], ['daegu', '대구'], ['gwangju', '광주'], ['daejeon', '대전'], ['incheon', '인천'], ['etc', '그 밖의 지역'],
];
export type TeamId = 'kia' | 'samsung' | 'doosan' | 'lg' | 'lotte' | 'ssg' | 'hanwha';
/** 구단과 연고지 — 고향을 고르면 구단을 먼저 추천한다. */
export const TEAMS: readonly { id: TeamId; name: string; region: RegionId }[] = [
  { id: 'kia', name: 'KIA 타이거즈', region: 'gwangju' }, { id: 'samsung', name: '삼성 라이온즈', region: 'daegu' },
  { id: 'doosan', name: '두산 베어스', region: 'seoul' }, { id: 'lg', name: 'LG 트윈스', region: 'seoul' },
  { id: 'lotte', name: '롯데 자이언츠', region: 'busan' }, { id: 'ssg', name: 'SSG 랜더스', region: 'incheon' },
  { id: 'hanwha', name: '한화 이글스', region: 'daejeon' },
];

export const CURATION_CATEGORIES: readonly [CurationCategory | 'all', string][] = [
  ['all', '전체'],
  ['tech', '사물·기술'],
  ['city', '도시·장소'],
  ['yearly', '해마다 돌아오는 날'],
  ['life', '생활·먹거리'],
  ['culture', '문화·스포츠'],
];

export const curations: Curation[] = [
  { curated: true, id: 'cur-christmas', interest: 'christmas', photo: '/timemachine/eras/2009.webp', insight: '1면의 성탄 소식이 해마다 무엇과 함께 실렸는지 비교해 보면, 시대의 걱정거리가 보입니다.', kind: 'yearly', category: 'yearly', title: '크리스마스는 어땠을까', blurb: '1965년부터 2024년까지, 성탄 전야의 1면을 나란히 펼쳐 봅니다.', cover: '1965', days: ['1965-12-24', '1975-12-24', '1995-12-24', '2005-12-24', '2015-12-24', '2024-12-24'], notes: ['1965년 성탄 전야의 1면', '1975년 성탄 전야의 1면', '1995년 성탄 전야의 1면', '2005년 성탄 전야의 1면', '2015년 성탄 전야의 1면', '2024년 성탄 전야의 1면'] },
  { curated: true, id: 'cur-car', interest: 'car', photo: '/timemachine/eras/1970.webp', insight: '초기 지면은 생산과 수출을, 최근 지면은 전기차와 배터리를 말합니다.', kind: 'change', category: 'tech', title: '달려 온 시간, 자동차', blurb: '첫 국산차가 거리에 나오던 때부터 전기차까지, 자동차가 바꾼 생활.', cover: '1976', days: ['1976-02-28', '1996-01-04', '2008-01-03', '2015-12-09', '2021-02-23'], notes: ['국산 승용차가 거리에 나오기 시작하던 무렵', '자동차가 집집마다 늘어나던 1990년대', '새해 자동차 시장 전망이 실리던 때', '친환경차 경쟁이 본격화되던 무렵', '전기차 전용 모델이 나오던 무렵'] },
  { curated: true, id: 'cur-seoul', interest: 'seoul', region: 'seoul', photo: '/timemachine/eras/2025.webp', insight: '도로와 철도에서 시작해 사람이 걷는 공간으로, 도시의 관심이 옮겨 갑니다.', kind: 'change', category: 'city', title: '서울은 어떻게 변했나', blurb: '고속도로와 지하철, 올림픽과 청계천. 도시의 얼굴이 바뀐 날들.', cover: '1970', days: ['1970-07-08', '1974-08-16', '1988-09-17', '1994-10-22', '2005-10-01', '2017-04-04'], notes: ['서울과 부산을 잇는 고속도로가 열린 다음 날', '서울에 지하철이 처음 달린 다음 날', '서울 올림픽이 막을 올린 날', '다리가 무너진 다음 날, 안전을 다시 묻던 아침', '복원된 청계천이 시민에게 열린 날', '초고층 타워가 문을 연 무렵'] },
  { curated: true, id: 'cur-ai', interest: 'ai', photo: '/timemachine/memories.webp', insight: '"기계가 이겼다"에서 "어떻게 함께 쓸까"로, 질문이 바뀌었습니다.', kind: 'change', category: 'tech', title: 'AI, 바둑판에서 일상까지', blurb: '알파고 대국에서 생성형 AI까지, 기계가 생각하기 시작한 10년.', cover: '2016', days: ['2016-03-10', '2016-03-16', '2022-12-08', '2023-03-16', '2025-01-31'], notes: ['인공지능과 바둑 대국이 시작된 무렵', '대국이 끝나고 AI를 다시 보게 된 때', '대화형 AI가 화제가 되기 시작한 무렵', '더 강한 AI 모델이 공개되던 무렵', 'AI 경쟁이 국가 단위로 커지던 때'] },
  { curated: true, id: 'cur-snack', interest: 'snack', photo: '/snack-1971.png', insight: '과자 한 봉지 값의 변화로 그 시절의 물가를 가늠해 볼 수 있습니다.', kind: 'change', category: 'life', title: '추억의 과자 가게', blurb: '50원짜리 새우깡부터 품귀 대란까지, 과자 한 봉지에 담긴 물가와 유행.', cover: '1971', days: ['1971-12-20', '1974-04-16', '1997-11-03', '2014-11-03', '2022-12-01'], notes: ['과자 한 봉지 값이 수십 원이던 때', '간식 시장이 커지던 1970년대', '외환위기 직전, 과자값도 들썩이던 때', '과자 품귀 현상이 화제가 되던 무렵', '장수 과자의 매출이 다시 주목받던 때'] },
  { curated: true, id: 'cur-seollal', interest: 'holiday', photo: '/timemachine/eras/1960.webp', kind: 'yearly', category: 'yearly', title: '설날의 풍경', blurb: '귀성길과 세뱃돈, 명절 물가. 설 전날 1면의 변화.', cover: '1990', days: ['1990-01-26', '2000-02-04', '2010-02-13', '2020-01-24', '2024-02-09'], notes: ['1990년 설을 앞둔 1면', '2000년 설을 앞둔 1면', '2010년 설을 앞둔 1면', '2020년 설을 앞둔 1면', '2024년 설을 앞둔 1면'] },
  { curated: true, id: 'cur-chuseok', interest: 'holiday', photo: '/myeongdong-1128.png', kind: 'yearly', category: 'yearly', title: '추석, 고향 가는 길', blurb: '추석을 앞둔 지면에 담긴 차례상과 귀성 행렬.', cover: '1995', days: ['1995-09-08', '2005-09-16', '2015-09-26', '2024-09-14'], notes: ['1995년 추석을 앞둔 1면', '2005년 추석을 앞둔 1면', '2015년 추석을 앞둔 1면', '2024년 추석을 앞둔 1면'] },
  { curated: true, id: 'cur-baseball', interest: 'baseball', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: '야구장의 시간', blurb: '금메달과 WBC, 천만 관중까지. 야구가 함께한 계절.', cover: '2008', days: ['1995-10-01', '2008-08-25', '2009-03-25', '2024-08-19'], notes: ['가을 야구가 한창이던 무렵', '올림픽 야구 결승 다음 날', '국제 대회 결승 다음 날', '관중 기록이 화제가 되던 여름'] },
  { curated: true, id: 'cur-books', interest: 'books', photo: '/timemachine/eras/1988.webp', kind: 'change', category: 'culture', title: '서점에 줄 서던 날', blurb: '대하소설의 완간부터 노벨문학상까지, 책이 뉴스가 된 날.', cover: '1994', days: ['1994-08-16', '2016-05-18', '2024-10-11'], notes: ['대하소설이 마침표를 찍던 무렵', '한국 소설이 해외 문학상을 받은 다음 날', '한국 작가가 노벨문학상을 받은 다음 날'] },
  { curated: true, id: 'cur-movies', interest: 'movies', photo: '/timemachine/jamsil-queue.png', kind: 'change', category: 'culture', title: '극장 앞의 긴 줄', blurb: '한국 영화가 극장가를 바꾸고 세계 무대에 선 순간들.', cover: '1999', days: ['1999-02-13', '2004-02-20', '2006-08-01', '2020-02-11'], notes: ['한국형 블록버스터가 개봉하던 무렵', '관객 천만 시대가 열리던 무렵', '여름 극장가가 붐비던 때', '한국 영화가 세계 시상식에서 상을 받은 다음 날'] },
  { curated: true, id: 'cur-drama', interest: 'drama', photo: '/retro-friends.png', kind: 'change', category: 'culture', title: '거리가 비던 드라마 시간', blurb: '본방송 시간이면 거리가 한산해지던 드라마들.', cover: '1995', days: ['1995-01-11', '2003-12-01', '2021-09-28'], notes: ['안방극장 화제작이 방영되던 무렵', '사극 드라마가 인기를 끌던 무렵', '한국 드라마가 세계 1위에 오르던 무렵'] },
  { curated: true, id: 'cur-baduk', interest: 'baduk', photo: '/timemachine/memories.webp', kind: 'change', category: 'culture', title: '바둑판 위의 반세기', blurb: '세계 대회 첫 우승부터 인공지능과의 대국까지, 한 수에 숨죽이던 날들.', cover: '1989', days: ['1989-09-06', '1996-03-01', '2016-03-14', '2017-05-29'], notes: ['세계 바둑 대회에서 한국 기사가 우승한 무렵', '한국 바둑이 세계 정상을 지키던 무렵', '인간이 인공지능에게서 한 판을 따낸 다음 날', '인공지능 바둑이 다시 화제가 된 무렵'] },
  { curated: true, id: 'cur-ramen', interest: 'ramen', photo: '/snack-biscuit.png', kind: 'change', category: 'life', title: '라면 한 그릇의 역사', blurb: '처음 나온 인스턴트 라면부터 수출 효자 상품이 되기까지.', cover: '1963', days: ['1963-09-17', '1989-11-04', '2004-03-15', '2023-01-10'], notes: ['인스턴트 라면이 처음 나오던 무렵', '라면 원료를 둘러싼 파동이 일던 무렵', '라면값과 서민 물가가 함께 오르내리던 때', 'K-라면 수출이 기록을 세우던 무렵'] },
  { curated: true, id: 'cur-busan', interest: 'seoul', region: 'busan', photo: '/timemachine/eras/2025.webp', kind: 'change', category: 'city', title: '부산은 어떻게 변했나', blurb: '아시안게임과 영화제, 바다 위 다리. 항구 도시의 얼굴이 바뀐 날들.', cover: '1996', days: ['1996-09-14', '2002-10-01', '2003-01-08', '2005-11-19'], notes: ['국제영화제가 처음 막을 올린 무렵', '아시안게임이 열리던 가을', '바다를 가로지르는 다리가 열리던 무렵', '정상회의가 부산에서 열리던 무렵'] },
  { curated: true, id: 'team-kia', interest: 'baseball', team: 'kia', region: 'gwangju', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: 'KIA 타이거즈의 가을', blurb: '광주의 함성이 1면에 오른 우승의 아침들.', cover: '2009', days: ['2009-10-26', '2017-10-31', '2024-10-29'], notes: ['한국시리즈 우승 다음 날', '8년 만의 우승 다음 날', '다시 정상에 선 다음 날'] },
  { curated: true, id: 'team-samsung', interest: 'baseball', team: 'samsung', region: 'daegu', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: '삼성 라이온즈의 가을', blurb: '대구가 기다리던 첫 우승부터 왕조의 시간까지.', cover: '2002', days: ['2002-11-11', '2011-11-01', '2014-11-12'], notes: ['첫 한국시리즈 우승 다음 날', '왕조가 시작되던 우승 다음 날', '연속 우승을 이어 가던 다음 날'] },
  { curated: true, id: 'team-doosan', interest: 'baseball', team: 'doosan', region: 'seoul', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: '두산 베어스의 가을', blurb: '곰들이 정상에 선 네 번의 아침.', cover: '1995', days: ['1995-10-23', '2001-10-29', '2015-11-02', '2019-10-28'], notes: ['한국시리즈 우승 다음 날', '기적 같은 우승 다음 날', '14년 만의 우승 다음 날', '역전 우승 다음 날'] },
  { curated: true, id: 'team-lg', interest: 'baseball', team: 'lg', region: 'seoul', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: 'LG 트윈스의 가을', blurb: '1990, 1994, 그리고 29년을 기다린 2023.', cover: '1990', days: ['1990-10-15', '1994-10-24', '2023-11-14'], notes: ['창단 첫해 우승 무렵', '신바람 야구로 우승한 다음 날', '29년 만의 우승 다음 날'] },
  { curated: true, id: 'team-lotte', interest: 'baseball', team: 'lotte', region: 'busan', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: '롯데 자이언츠의 가을', blurb: '사직구장이 다시 가을 야구를 맞던 날.', cover: '2008', days: ['2008-10-08'], notes: ['8년 만에 가을 야구에 나선 무렵'] },
  { curated: true, id: 'team-ssg', interest: 'baseball', team: 'ssg', region: 'incheon', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: 'SSG 랜더스의 가을', blurb: '인천 야구가 정상에 선 아침들.', cover: '2007', days: ['2007-10-30', '2008-11-01', '2018-11-13', '2022-11-09'], notes: ['첫 한국시리즈 우승 다음 날', '2년 연속 우승 다음 날', '다시 정상에 선 다음 날', '새 이름으로 우승한 다음 날'] },
  { curated: true, id: 'team-hanwha', interest: 'baseball', team: 'hanwha', region: 'daejeon', photo: '/timemachine/eras/2002.webp', kind: 'change', category: 'culture', title: '한화 이글스의 시간', blurb: '1999년의 우승과 대전의 오랜 응원.', cover: '1999', days: ['1999-10-30', '2006-10-30', '2024-08-15'], notes: ['한국시리즈 우승 무렵', '한국시리즈에 다시 오른 무렵', '구름 관중이 화제가 되던 여름'] },
];
