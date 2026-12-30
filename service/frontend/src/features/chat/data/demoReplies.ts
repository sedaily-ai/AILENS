// 대화 화면 데모 응답. 백엔드 연결 전 시안용 고정 데이터이며 실제 기사·수치가 아니다.
// 설계서 v1.3 5-2(답변 원칙)·5-4(심화 질문 대응)·스토리보드 화면 1~6 기준으로 구성했다.

export type DemoEvidence = { title: string; date: string; note: string; /** 실제 기사 원문 주소(백엔드 응답에만 있다). */ link?: string; /** 에이전트 경로에서 이 기사를 찾은 각도 id(원인·영향 등). */ angle?: string | null };
export type DemoChip = { label: string; next: string };
export type AngleItem = { id: string; label: string };
export type DemoReply = {
  text: string;
  evidence?: DemoEvidence[];
  notice?: string;
  chips: DemoChip[];
  /** 에이전트 경로에서만: 실제로 실행한 도구 요약("원인 검색 · 4건")과 답에 반영한 각도·아직 안 본 각도. */
  steps?: string[];
  angles?: { covered: AngleItem[]; remaining: AngleItem[] };
  /** 로그인하지 않은 방문자에게만: 서버가 센 남은 무료 질문 수. */
  guestRemaining?: number;
};

export const DEMO_REPLIES: Record<string, DemoReply> = {
  intro: {
    text: '무엇이 궁금하세요? 기사에서 나온 내용은 근거와 함께 답해 드려요.',
    chips: [
      { label: '오늘 중요한 것 2가지', next: 'important' },
      { label: '환율 왜 올랐어?', next: 'fx' },
      { label: '전세대출 금리 영향', next: 'loan' },
      { label: '이번 주말 전시 추천', next: 'exhibit' },
    ],
  },
  fx: {
    text: '요즘 달러가 오른 건 미국 금리가 높게 유지되면서 자금이 달러로 몰리기 때문이에요. 지난달과 비교해서 무엇이 달라졌는지도 같이 볼게요.',
    evidence: [
      { title: '「미국 금리 동결, 달러 강세」', date: '12.15', note: '달러 1,344.4원 마감' },
      { title: '「외국인 순매도 확대」', date: '12.09', note: '코스피 하락 동반' },
    ],
    chips: [
      { label: '지난달과 비교', next: 'fxCompare' },
      { label: '내 대출금리엔?', next: 'loan' },
    ],
  },
  fxCompare: {
    text: '12월 초에는 외국인 매도가 중심이었다면, 이번 주에는 미국 금리 동결 발표가 달러 강세를 더 키운 쪽으로 보도됐어요.',
    evidence: [{ title: '「미국 금리 동결, 달러 강세」', date: '12.15', note: '금리 동결 발표 직후 원·달러 상승' }],
    chips: [{ label: '전세대출 금리 영향', next: 'loan' }, { label: '오늘 중요한 것 2가지', next: 'important' }],
  },
  loan: {
    text: '확인된 보도 범위에서 말씀드릴게요. 기사에는 전세대출 금리 전망이 아직 없어서, 단정하기는 어려워요.',
    notice: '근거 부족 · 직접 다룬 기사를 찾지 못했어요. 한국은행 금리 발표 일정과 함께 확인해 드릴까요?',
    chips: [
      { label: '금리 발표 일정 보기', next: 'loanSchedule' },
      { label: '비슷한 기사 보기', next: 'fx' },
    ],
  },
  loanSchedule: {
    text: '다음 기준금리 결정 일정은 한국은행 발표 페이지에서 확인할 수 있어요. 이 화면에서는 일정 자체를 확정해 드리지 않아요.',
    chips: [{ label: '환율 왜 올랐어?', next: 'fx' }, { label: '오늘 중요한 것 2가지', next: 'important' }],
  },
  important: {
    text: '오늘 기사가 많아서 관심 분야부터 좁혀 볼게요. 어느 쪽이 궁금하세요?',
    chips: [
      { label: '금융·증시', next: 'markets' },
      { label: '부동산', next: 'property' },
      { label: '산업·기업', next: 'industry' },
      { label: '정책·국제', next: 'policy' },
    ],
  },
  markets: {
    text: '증시에서는 외국인 매도 확대와 환율 상승이 함께 보도됐어요. 두 흐름이 같은 날 겹쳤다는 점이 핵심이에요.',
    evidence: [{ title: '「외국인 순매도 확대」', date: '12.09', note: '코스피 하락 동반' }],
    chips: [{ label: '환율 왜 올랐어?', next: 'fx' }, { label: '다른 분야 보기', next: 'important' }],
  },
  property: {
    text: '부동산 쪽은 대출 금리 흐름이 핵심으로 보도되고 있어요. 전세대출 영향은 아직 직접 다룬 기사가 적어요.',
    chips: [{ label: '전세대출 금리 영향', next: 'loan' }, { label: '다른 분야 보기', next: 'important' }],
  },
  industry: {
    text: '산업 쪽에서는 반도체 공급 확대 보도가 가장 크게 나왔어요. 실적 전망과 함께 읽으면 흐름이 잡혀요.',
    evidence: [{ title: 'HBM 공급 확대 보도', date: '12.14', note: '공급 계획 상향' }],
    chips: [{ label: '다른 분야 보기', next: 'important' }, { label: '투자 판단은 어떻게?', next: 'invest' }],
  },
  policy: {
    text: '정책·국제 쪽은 미국 금리 동결이 가장 큰 변화예요. 국내 정책 보도는 이번 주에 뚜렷한 변화가 없어요.',
    evidence: [{ title: '「미국 금리 동결, 달러 강세」', date: '12.15', note: '국제 금리 발표' }],
    chips: [{ label: '환율 왜 올랐어?', next: 'fx' }, { label: '다른 분야 보기', next: 'important' }],
  },
  invest: {
    text: '매수·매도 추천은 드릴 수 없어요. 대신 판단에 도움이 되도록 최근 보도 기준 긍정 요인 2가지와 리스크 1가지는 정리해 드릴게요.',
    evidence: [
      { title: '긍정 · HBM 공급 확대 보도', date: '12.14', note: '공급 계획 상향' },
      { title: '긍정 · 1분기 실적 개선 전망', date: '12.16', note: '전망 보도' },
      { title: '리스크 · 외국인 순매도 확대', date: '12.09', note: '코스피 하락 동반' },
    ],
    notice: '이 응답은 투자 자문이 아니며, 판단과 책임은 이용자에게 있어요.',
    chips: [{ label: '리스크 더 자세히', next: 'risk' }, { label: '관련 기사 전체', next: 'industry' }],
  },
  risk: {
    text: '가장 큰 리스크는 외국인 매도가 이어지는 흐름이에요. 환율이 함께 오르면 외국인 자금 이탈 우려가 커진다는 보도가 있었어요.',
    evidence: [{ title: '「외국인 순매도 확대」', date: '12.09', note: '코스피 하락 동반' }],
    chips: [{ label: '환율 왜 올랐어?', next: 'fx' }],
  },
  exhibit: {
    text: '문화 기사에서 이번 주말 전시 2곳을 찾았어요. 예매 마감이 가까운 곳부터 보여 드릴게요.',
    evidence: [
      { title: '○○ 사진전', date: '12.16', note: '주말 마감 임박' },
      { title: '△△ 미디어아트', date: '12.16', note: '평일 예약 가능' },
    ],
    notice: '데모 화면이라 외부 예매 페이지는 연결하지 않아요.',
    chips: [{ label: '예매 페이지 열기', next: 'exhibitOpen' }, { label: '다른 전시 보기', next: 'exhibit' }],
  },
  exhibitOpen: {
    text: '예매는 이용자가 직접 진행해요. 실제 서비스에서는 공식 예매 주소로 이동하기 전에 외부 이동 안내를 먼저 보여 드려요.',
    chips: [{ label: '오늘 중요한 것 2가지', next: 'important' }],
  },
  fallback: {
    text: '이 질문은 지금 데모 범위에 없어요. 아래 질문을 눌러 보세요.',
    chips: [
      { label: '오늘 중요한 것 2가지', next: 'important' },
      { label: '환율 왜 올랐어?', next: 'fx' },
      { label: '전세대출 금리 영향', next: 'loan' },
    ],
  },
};

// 자유 입력 키워드 → 응답 id. 위에서부터 먼저 맞는 규칙을 쓴다.
const KEYWORD_RULES: { words: string[]; id: string }[] = [
  { words: ['사도', '매수', '매도', '살까', '팔까', '투자'], id: 'invest' },
  { words: ['환율', '달러', '원화'], id: 'fx' },
  { words: ['전세', '대출', '금리'], id: 'loan' },
  { words: ['전시', '주말', '공연'], id: 'exhibit' },
  { words: ['중요', '뭐가', '요즘', '오늘'], id: 'important' },
];

export function matchDemoReply(input: string): string {
  const text = input.replace(/\s/g, '');
  const hit = KEYWORD_RULES.find((rule) => rule.words.some((w) => text.includes(w)));
  return hit ? hit.id : 'fallback';
}
