import { GUIDES, type GuideId } from './yearEndTax';

/**
 * 연말정산 토크 레터 시안(목업). 사실·수치는 서울경제 기사에서만 가져온다.
 * 2023~2025년 항목은 빅카인즈 조회 도입부(약 200자) 기준이라 그해 다른 혜택이 빠졌을 수 있다.
 * 패널 발언은 AI가 쓴 해석·질문이며 화면에서 사실과 구분해 표시한다.
 */

export const TALK_TITLE = '연말정산은 4년째 어디를 보고 있을까';
export const TALK_KICKER = 'LENS 토크 레터 · 2026.12.17';

export interface Src { date: string; title: string; url?: string }

export interface YearStop {
  year: number;
  /** 한 단어로 요약한 그해의 초점 */
  focus: string;
  question: string;
  facts: string[];
  src: Src;
}

export const YEARS: YearStop[] = [
  {
    year: 2023, focus: '점심값', question: '오늘 먹은 점심은 돈이 되나',
    facts: ['식대 비과세 한도 월 10만 원 → 20만 원', '영화 관람료 30% 소득공제'],
    src: { date: '2023.12.11', title: '달라지는 2023년도 연말정산…영화 관람료 30% 소득공제', url: 'http://www.sedaily.com/NewsView/29YGXMQADW' },
  },
  {
    year: 2024, focus: '결혼', question: '결혼은 돈이 되나',
    facts: ['결혼세액공제 신설', '그해 혼인신고하면 50만 원 세액공제'],
    src: { date: '2024.12.18', title: "결혼하면 '50만원' 번다…올해 달라진 연말정산 '꿀팁' 공개", url: 'http://www.sedaily.com/NewsView/2DI64CE47J' },
  },
  {
    year: 2025, focus: '아이와 몸', question: '아이를 키우고 몸을 돌보면 돈이 되나',
    facts: ['자녀 세액공제 1명당 10만 원 증가', '신혼부부 부부 합산 최대 100만 원', '7월부터 수영장·헬스장 이용료 30% 소득공제'],
    src: { date: '2025.12.17', title: '"수영장·헬스장 이용료 30% 공제"…자녀 공제 10만원 \'쑥\'', url: 'http://www.sedaily.com/NewsView/2H1RK95DRQ' },
  },
  {
    year: 2026, focus: '학원비와 집', question: '아이 키우는 비용과 사는 집은 돈이 되나',
    facts: [
      '초2 이하 예체능 학원비 15% 세액공제(교과 학원 제외)',
      '대학생 자녀 소득 요건 폐지, 1인당 최대 135만 원',
      '보육수당 비과세 자녀 1인당 월 20만 원(6세 이하 2명이면 연 240만 → 480만 원)',
      '카드 공제 한도 자녀 수 따라 확대(7천만 원 이하 300만 → 350만·400만 원)',
      '따로 사는 무주택 맞벌이 각자 월세 공제(15~17%)',
      '국민성장펀드 40% 소득공제 · 고향사랑기부 40%',
    ],
    src: { date: '2026.12.17', title: '초등 저학년 태권도·피아노비 15% 공제…카드 소득공제 최대 400만원', url: 'https://www.sedaily.com/article/20127576' },
  },
];

export interface Remark {
  who: GuideId;
  role: string;
  /** 발언. 사실 부분은 fact 로 따로 뺀다. */
  line: string;
  /** 발언이 기대는 기사 사실(없으면 순수 의견·질문) */
  fact?: string;
}

export const PANEL: Remark[] = [
  {
    who: 'minchul', role: '따져 보는 쪽',
    line: '숫자로 보면 분명해요. 올해 새로 생긴 일곱 가지 중 다섯 개가 자녀나 맞벌이랑 연결돼 있어요. 그렇다면 "13월의 월급"은 이제 모두한테 맞는 말은 아닌 거죠.',
    fact: '자녀가 없는 직장인에게 새로 열린 항목은 국민성장펀드와 고향사랑기부 둘',
  },
  {
    who: 'haeun', role: '사람 마음을 보는 쪽',
    line: '세금이 늘어난 건 아닌데, 남들이 받는 걸 나만 못 받는다고 느끼면 그것도 박탈감이잖아요. 그래도 아이 둘 키우는 집엔 학원비 15%가 얼마나 반가울지도 알겠어요.',
    fact: '작년 12월 미혼 직장인들 "싱글세 같다"(서울경제 2025.12.23)',
  },
  {
    who: 'junseo', role: '실속 챙기는 쪽',
    line: '감정은 감정이고, 받을 건 받아야죠. 대부분은 챙길 걸 안 챙겨서 토해 내요. 국세청 카톡 오면 무시하지 말고 꼭 열어 보세요.',
    fact: '근로자 5명 중 1명은 오히려 세금을 더 냄(2025.12.13) · 올해 카톡 안내 82만 7,000명',
  },
  {
    who: 'soyul', role: '요즘 감각',
    line: '펀드 3,000만 원까지 40% 공제면 크긴 한데, 그 돈을 넣을 수 있는 사회초년생이 얼마나 될까요? 혜택이 있어도 쓸 수 있는 사람은 따로 있는 거죠.',
  },
];

export const CHECKS: { id: string; label: string; hint: string }[] = [
  { id: 'arts', label: '초2 이하 아이가 예체능 학원에 다닌다', hint: '학원비 15% 세액공제' },
  { id: 'univ', label: '대학생 자녀가 있다', hint: '1인당 최대 135만 원, 소득 요건 없음' },
  { id: 'care', label: '6세 이하 아이가 있고 보육수당을 받는다', hint: '자녀 1인당 월 20만 원 비과세' },
  { id: 'card', label: '카드를 많이 쓰고 자녀가 있다', hint: '공제 한도 최대 400만 원' },
  { id: 'rent', label: '배우자와 다른 시·군·구에 살며 각자 월세를 낸다', hint: '각자 월세 세액공제 15~17%' },
  { id: 'fund', label: '국민성장펀드에 넣었거나 고향사랑기부를 했다', hint: '40% 공제' },
];

export const TALK_SOURCES: Src[] = [
  { date: '2026.12.17', title: '초등 저학년 태권도·피아노비 15% 공제…카드 소득공제 최대 400만원', url: 'https://www.sedaily.com/article/20127576' },
  { date: '2026.12.16', title: "초등생 학원비부터 대학 등록금까지…자녀 둔 직장인 연말정산 '꿀팁'", url: 'https://www.sedaily.com/article/20127410' },
  { date: '2025.12.23', title: "연말정산 '13월의 월급'은 남 얘기…미혼 직장인들 \"싱글세 같아요\"", url: 'http://www.sedaily.com/NewsView/2H1UCF21P5' },
  { date: '2025.12.13', title: '"다들 돌려받는데 왜 나만 냈지?"…이번 달 \'연말정산\' 막차', url: 'http://www.sedaily.com/NewsView/2H1PRB2I32' },
  ...YEARS.slice(0, 3).map((y) => y.src),
];

export const guideOf = (id: GuideId) => GUIDES.find((g) => g.id === id)!;
