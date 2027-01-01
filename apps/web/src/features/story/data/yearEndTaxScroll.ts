/**
 * 연말정산 스크롤 인터랙티브 시안(목업). 사실·수치는 서울경제 기사에서만 가져온다.
 * 2023~2025년 항목은 빅카인즈 조회 도입부(약 200자) 기준.
 */

export interface ReceiptLine { label: string; value: string }
export interface YearReceipt {
  year: number;
  focus: string;
  question: string;
  /** 스크롤 단계에서 읽히는 진행 멘트(해석) */
  talk: string;
  lines: ReceiptLine[];
  src: { date: string; title: string; url: string };
}

export const RECEIPTS: YearReceipt[] = [
  {
    year: 2023, focus: '점심값', question: '오늘 먹은 점심은 돈이 되나',
    talk: '2023년엔 점심값이었어요. 밥 먹고 영화 보는 사람, 그러니까 직장인 거의 모두가 해당됐죠.',
    lines: [
      { label: '식대 비과세 한도(월)', value: '100,000 → 200,000' },
      { label: '영화 관람료 소득공제율', value: '30%' },
    ],
    src: { date: '2023.12.11', title: '달라지는 2023년도 연말정산…영화 관람료 30% 소득공제', url: 'http://www.sedaily.com/NewsView/29YGXMQADW' },
  },
  {
    year: 2024, focus: '결혼', question: '결혼은 돈이 되나',
    talk: '2024년엔 영수증이 아니라 서류 한 장이었어요. 혼인신고서요.',
    lines: [
      { label: '결혼세액공제(신설)', value: '500,000' },
    ],
    src: { date: '2024.12.18', title: "결혼하면 '50만원' 번다…올해 달라진 연말정산 '꿀팁' 공개", url: 'http://www.sedaily.com/NewsView/2DI64CE47J' },
  },
  {
    year: 2025, focus: '아이와 몸', question: '아이를 키우고 몸을 돌보면 돈이 되나',
    talk: '2025년엔 아이와 몸. 자녀 공제가 늘고, 헬스장 영수증까지 들어왔어요.',
    lines: [
      { label: '자녀 세액공제(1명당)', value: '+100,000' },
      { label: '신혼부부 합산 최대', value: '1,000,000' },
      { label: '수영장·헬스장(7월~)', value: '30%' },
    ],
    src: { date: '2025.12.17', title: '"수영장·헬스장 이용료 30% 공제"…자녀 공제 10만원 \'쑥\'', url: 'http://www.sedaily.com/NewsView/2H1RK95DRQ' },
  },
  {
    year: 2026, focus: '학원비와 집', question: '아이 키우는 비용과 사는 집은 돈이 되나',
    talk: '그리고 올해. 아이 학원비, 대학 등록금, 월세 계약서까지. 카메라가 한 사람 인생을 따라가듯 한 칸씩 옮겨 왔어요.',
    lines: [
      { label: '예체능 학원비(초2 이하)', value: '15%' },
      { label: '대학생 자녀 교육비(1인)', value: '최대 1,350,000' },
      { label: '보육수당 비과세(6세 이하 2명/연)', value: '2,400,000 → 4,800,000' },
      { label: '카드 공제 한도(7천 이하·2명+)', value: '3,000,000 → 4,000,000' },
      { label: '따로 사는 맞벌이 월세', value: '15~17%' },
      { label: '국민성장펀드 소득공제', value: '40%' },
    ],
    src: { date: '2026.12.17', title: '초등 저학년 태권도·피아노비 15% 공제…카드 소득공제 최대 400만원', url: 'https://www.sedaily.com/article/20127576' },
  },
];

/** 카드 소득공제 기본한도(만 원). 자녀 0명의 올해 한도는 기사로 확인되지 않아 null. */
export function cardLimit(pay: 'low' | 'high', kids: 0 | 1 | 2): { before: number; after: number | null } {
  const before = pay === 'low' ? 300 : 250;
  if (kids === 0) return { before, after: null };
  if (pay === 'low') return { before, after: kids === 1 ? 350 : 400 };
  return { before, after: kids === 1 ? 275 : 300 };
}

export interface PaperSlip { id: string; kind: string; label: string; hint: string }
export const SLIPS: PaperSlip[] = [
  { id: 'arts', kind: '학원비 영수증', label: '태권도·피아노·미술 (초2 이하)', hint: '15% 세액공제' },
  { id: 'univ', kind: '등록금 고지서', label: '대학생 자녀 등록금', hint: '1인당 최대 135만 원' },
  { id: 'care', kind: '급여명세서', label: '보육수당 (6세 이하 자녀)', hint: '자녀 1인당 월 20만 원 비과세' },
  { id: 'card', kind: '카드 명세서', label: '카드 사용액 (자녀 있음)', hint: '한도 최대 400만 원' },
  { id: 'rent', kind: '월세 계약서', label: '배우자와 다른 시·군·구, 각자 월세', hint: '15~17% 세액공제' },
  { id: 'fund', kind: '가입 확인서', label: '국민성장펀드 · 고향사랑기부', hint: '40% 공제' },
  { id: 'gym', kind: '헬스장 영수증', label: '헬스장·수영장 이용료', hint: '작년(2025) 7월부터 30%' },
];
