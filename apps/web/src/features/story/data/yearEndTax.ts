import { LENS_PERSPECTIVES } from '@/shared/constants/lensPerspectives';

/**
 * 연말정산 이야기 시안(목업 데이터). 사실과 수치는 서울경제 기자 원문(국세청 2026 귀속 연말정산 안내, 2026-12-17)에서만 가져온다.
 * 가이드 대사는 AI가 정리한 해설이며 화면에서 "기자가 쓴 사실"과 구분해 표시한다.
 */

export const STORY_TITLE = '올해 연말정산, 챙길 게 늘었다';
export const STORY_DECK = '국세청이 17일 올해 귀속 연말정산 안내를 냈어요. 주거·양육 공제가 넓어졌습니다.';

export interface StorySource { key: string; title: string; date: string; role: '핵심' | '보조' }
export const STORY_SOURCES: StorySource[] = [
  { key: '20127576', title: '초등 저학년 태권도·피아노비 15% 공제…카드 소득공제 최대 400만원', date: '12.17', role: '핵심' },
  { key: '20127410', title: '초등생 학원비부터 대학 등록금까지…자녀 둔 직장인 연말정산 꿀팁', date: '12.16', role: '보조' },
];
export const sourceUrl = (key: string) => `https://www.sedaily.com/article/${key}`;

export type GuideId = 'minchul' | 'haeun' | 'junseo' | 'soyul';
export interface Guide {
  id: GuideId; name: string; mode: string; tagline: string; duration: string;
  illustration: string; color: string; tint: string;
  /** 단계별 대사 */
  say: { intro: string; ask: Record<QuestionId, string>; result: (n: number) => string };
}

const P = LENS_PERSPECTIVES;
export type QuestionId = 'kids' | 'pay' | 'couple' | 'invest';

export const GUIDES: Guide[] = [
  {
    id: 'minchul', name: '민철', mode: P[0].short, tagline: P[0].tagline, duration: '2분 읽기',
    illustration: P[0].illustration, color: P[0].color, tint: P[0].tint,
    say: {
      intro: '안녕하세요, 민철이에요. 바뀐 규정을 순서대로 짚어 드릴게요. 먼저 몇 가지만 여쭤볼게요.',
      ask: {
        kids: '자녀가 있으시다면 해당하는 나이대를 모두 골라 주세요.',
        pay: '총급여가 어느 구간인가요? 공제 한도가 구간마다 달라요.',
        couple: '혹시 직장 때문에 배우자와 서로 다른 시·군·구에 따로 사시나요?',
        invest: '올해 새로 소득공제가 생긴 항목이에요. 해당하는 것이 있나요?',
      },
      result: (n) => `정리해 보니 올해 새로 확인해 볼 항목이 ${n}개예요. 근거 문장과 함께 보세요.`,
      },
    },
    {
      id: 'haeun', name: '하은', mode: P[1].short, tagline: P[1].tagline, duration: '30초 스와이프',
      illustration: P[1].illustration, color: P[1].color, tint: P[1].tint,
      say: {
        intro: '하은이에요! 연말정산, 어렵게 느껴지죠? 컷 넘기듯 하나씩 골라 봐요.',
        ask: {
          kids: '아이가 있다면 몇 살쯤인지 콕콕 골라 주세요!',
          pay: '월급(총급여)이 어디쯤이에요? 한도가 달라져요.',
          couple: '혹시 떨어져 사는 맞벌이예요? 이럴 땐 월세 공제가 생겼대요!',
          invest: '이런 투자나 기부 해보셨어요?',
        },
        result: (n) => `짠! 챙길 거 ${n}개 찾았어요. 하나씩 눌러서 확인해 봐요!`,
      },
    },
    {
      id: 'junseo', name: '준서', mode: P[2].short, tagline: P[2].tagline, duration: '3분 청취',
      illustration: P[2].illustration, color: P[2].color, tint: P[2].tint,
      say: {
        intro: '준서입니다. 이동 중이시죠? 질문 네 개만 답하시면 결과를 읽어 드릴게요.',
        ask: {
          kids: '자녀 나이대부터 알려 주세요. 해당되는 것은 모두요.',
          pay: '총급여 구간은요? 카드 한도가 여기서 갈려요.',
          couple: '떨어져 사는 무주택 맞벌이 부부이신가요?',
          invest: '국민성장펀드나 고향사랑기부, 해당 있으세요?',
        },
        result: (n) => `확인된 항목은 ${n}개입니다. 순서대로 말씀드릴게요.`,
      },
    },
    {
      id: 'soyul', name: '소율', mode: P[3].short, tagline: P[3].tagline, duration: '짧은 영상',
      illustration: P[3].illustration, color: P[3].color, tint: P[3].tint,
      say: {
        intro: '소율이에요. 3초 컷으로 갈게요. 네 가지만 눌러 주세요.',
        ask: {
          kids: '자녀 나이대, 해당하는 거 전부!',
          pay: '총급여 구간!',
          couple: '떨어져 사는 맞벌이?',
          invest: '투자·기부, 있으면 선택!',
        },
        result: (n) => `핵심 ${n}가지, 바로 보여 드려요.`,
      },
    },
  ];

export type KidKey = 'under6' | 'under9' | 'college';
export type PayKey = 'le7000' | 'le8000' | 'gt8000';
export type InvestKey = 'fund' | 'hometown';
export interface Answers {
  kids: KidKey[]; kidCount: 0 | 1 | 2 | 3; pay: PayKey | null; couple: boolean | null; invest: InvestKey[];
}
export const EMPTY_ANSWERS: Answers = { kids: [], kidCount: 0, pay: null, couple: null, invest: [] };

export const KID_OPTIONS: { key: KidKey; label: string; sub: string }[] = [
  { key: 'under6', label: '6세 이하', sub: '보육수당' },
  { key: 'under9', label: '초등 2학년 이하', sub: '예체능 학원비' },
  { key: 'college', label: '대학생 자녀', sub: '교육비' },
];
export const PAY_OPTIONS: { key: PayKey; label: string }[] = [
  { key: 'le7000', label: '7천만 원 이하' },
  { key: 'le8000', label: '7천만 원 초과 8천만 원 이하' },
  { key: 'gt8000', label: '8천만 원 초과' },
];
export const INVEST_OPTIONS: { key: InvestKey; label: string }[] = [
  { key: 'fund', label: '국민참여형 국민성장펀드' },
  { key: 'hometown', label: '고향사랑기부' },
];

export interface ResultItem { id: string; title: string; fact: string; quote: string; source: string; note?: string }

/** 답변으로 해당 항목을 고른다. 문구는 모두 기자 원문(20127576·20127410)의 수치를 옮긴 것이다. */
export function buildResult(a: Answers): ResultItem[] {
  const out: ResultItem[] = [];
  const cardLimit = (() => {
    if (!a.pay) return null;
    const hi = a.pay !== 'le7000';
    const kids = a.kidCount;
    const base = hi ? 250 : 300;
    const next = hi ? (kids === 0 ? 250 : kids === 1 ? 275 : 300) : (kids === 0 ? 300 : kids === 1 ? 350 : 400);
    return { base, next, up: next > base };
  })();
  if (cardLimit?.up) {
    out.push({
      id: 'card', title: '신용카드 소득공제 한도가 늘어요',
      fact: `기본한도 ${cardLimit.base}만 원 → ${cardLimit.next}만 원`,
      quote: '신용카드 등 사용액에 대한 소득공제 기본한도도 자녀 수에 따라 차등 적용된다.',
      source: '20127576',
    });
  }
  if (a.kids.includes('under9')) {
    out.push({
      id: 'academy', title: '예체능 학원비도 세액공제를 받아요',
      fact: '9세 미만·초2 이하 자녀의 피아노·미술·무용·태권도 등 15%',
      quote: '영어·수학 등 일반 교과목 학원비는 공제 대상이 아니다.',
      source: '20127576',
    });
  }
  if (a.kids.includes('college')) {
    out.push({
      id: 'college', title: '대학생 자녀 교육비 공제의 소득 요건이 없어졌어요',
      fact: '자녀 1인당 최대 135만 원 세액공제',
      quote: '올해부터는 이런 소득요건이 사라져 대학생 자녀 1인당 최대 135만원의 세액공제가 가능해진다.',
      source: '20127576',
    });
  }
  if (a.kids.includes('under6')) {
    out.push({
      id: 'care', title: '보육수당 비과세 한도가 자녀 기준으로 바뀌어요',
      fact: '근로자 1인당 월 20만 원 → 자녀 1인당 월 20만 원',
      quote: '6세 이하 자녀가 2명인 근로자의 보육수당 비과세 한도도 연 240만원에서 480만원으로 두 배 늘어난다.',
      source: '20127576',
    });
  }
  if (a.couple && a.pay && a.pay !== 'gt8000') {
    out.push({
      id: 'rent', title: '떨어져 사는 무주택 맞벌이는 각자 월세 공제를 받아요',
      fact: '총급여 8천만 원 이하, 부부 합산 연 1,000만 원 한도, 공제율 15~17%',
      quote: '직장 등의 이유로 서로 다른 시·군·구에 거주하는 무주택 맞벌이 부부는 각각 월세 세액공제를 받을 수 있다.',
      source: '20127576', note: a.kidCount >= 3 ? '자녀 3명 이상이면 주택 면적 기준이 85㎡에서 100㎡로 완화돼요.' : undefined,
    });
  }
  if (a.invest.includes('fund')) {
    out.push({
      id: 'fund', title: '국민성장펀드 투자에도 소득공제가 생겼어요',
      fact: '3,000만 원까지 40%, 7,000만 원 이상 투자 시 최대 1,800만 원',
      quote: '국민참여형 국민성장펀드 투자자도 새롭게 소득공제 혜택을 받는다.',
      source: '20127576',
    });
  }
  if (a.invest.includes('hometown')) {
    out.push({
      id: 'hometown', title: '고향사랑기부 공제율이 올라가요',
      fact: '10만 원 초과 20만 원 이하 구간 세액공제율 40%',
      quote: '고향사랑기부금은 10만원 초과 20만원 이하 구간의 세액공제율이 40%로 높아진다.',
      source: '20127576',
    });
  }
  return out;
}

export const TAX_NOTICE = '국세청이 공개한 일반 기준을 정리한 것이에요. 내 세액은 연말정산 간소화 서비스(내년 1월 15일 개통)에서 확인하세요.';
