import { myeongdongBundle } from './myeongdongBundle';
/**
 * 지면 "묶음" 보기용 목록(시안·목업). 여러 서울경제 기사를 한 주제로 묶은 인터랙티브 이야기.
 * static=true 는 전용 경로(/story/year-end-tax-scroll)가 따로 있는 것.
 */
export interface StoryBundle {
  date: string; // YYYY-MM-DD
  tag: string;
  title: string;
  deck: string;
  href: string;
  sourceCount: number;
  compare: string; // 무엇과 비교하는지 한 줄
  image: string; // 원문 기사 보도사진
  caption: string;
  sources: { url?: string; date: string; title: string }[]; // 묶은 기사 일부(지면 표시용)
  static?: boolean;
}

export const STORY_BUNDLES: StoryBundle[] = [
  myeongdongBundle,
  {
    date: '2026-12-17', tag: '생활·세금', static: true,
    title: '연말정산은 4년째 어디를 보고 있을까',
    deck: '점심값에서 혼인신고서, 아이, 그리고 올해 학원비와 월세까지. 4년 치 영수증으로 되감아 본 올해 연말정산.',
    href: '/story/year-end-tax-scroll', sourceCount: 7, compare: '2023 → 2026, 4년 비교',
    image: 'https://wimg.sedaily.com/news/cms/2026/12/16/news-p.v1.20261216.ce4c62a102f34cf8b327c8c25be3101e_P1.png', caption: '올해부터 초등 2학년 이하 예체능 학원비도 세액공제 대상이 된다. 서울경제 원문 사진',
    sources: [{ date: '12.17', title: '초등 저학년 태권도·피아노비 15% 공제…카드 소득공제 최대 400만원' }, { date: '12.16', title: '초등생 학원비부터 대학 등록금까지…자녀 둔 직장인 연말정산 꿀팁' }, { date: '2025.12.23', title: "연말정산 '13월의 월급'은 남 얘기…미혼 직장인들 \"싱글세 같아요\"" }, { date: '2024.12.18', title: "결혼하면 '50만원' 번다…올해 달라진 연말정산 '꿀팁'" }],
  },
  {
    date: '2026-12-17', tag: '소비',
    title: '송년회 계산서는 왜 2만 원대가 됐을까',
    deck: '작년엔 호텔 뷔페 아니면 홈파티였던 연말. 올해는 1인당 얼마인지 미리 아는 가성비 뷔페와 듀프로.',
    href: '/story/year-end-value', sourceCount: 7, compare: '2025 → 2026, 1년 비교',
    image: 'https://wimg.sedaily.com/news/cms/2026/12/16/news-p.v1.20261216.a3554a92f07f4743b7bad253032d0196_P1.jpg', caption: '애슐리퀸즈 매장. 서울경제 원문 사진',
    sources: [],
  },
  {
    date: '2026-12-17', tag: 'AI',
    title: 'AI 비서한테 어디까지 맡길 수 있을까',
    deck: '2년 전 "곧 온다"던 AI 비서가 이번 주 카톡과 앱으로 들어왔다. 나라면 어디까지 맡길지 골라 보기.',
    href: '/story/ai-assistant', sourceCount: 9, compare: '2024 → 2026, 2년 비교',
    image: 'https://wimg.sedaily.com/news/cms/2026/12/17/news-p.v1.20261217.59ea6629b2b4424eae30eafdb828ad12_P1.jpg', caption: '카카오 AI 비서 발표 현장. 서울경제 원문 사진',
    sources: [],
  },
  {
    date: '2026-12-17', tag: '화제',
    title: '알바생 영상 한 편이 바꾼 3주',
    deck: '3,500만 뷰, 첫 주 매출 27%, 앱 이용자는 작년의 세 배 가까이. 순채 열풍을 주문표로 넘겨 보기.',
    href: '/story/soonchae', sourceCount: 2, compare: '3주 타임라인 + 1년 전 앱 이용자',
    image: 'https://wimg.sedaily.com/news/cms/2026/12/16/news-p.v1.20261216.a3bb68b065fd44679bdf06d7a01ec8a2_P1.png', caption: '유튜브 이순채 영상 장면. 서울경제 원문 사진',
    sources: [],
  },
];
