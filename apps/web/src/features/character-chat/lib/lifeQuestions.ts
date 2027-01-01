import type { Msg } from './localHistory';

export const LIFE_TITLE = '생활 질문';
export const LIFE_EXAMPLES = [
  '물가 상승률이 낮아졌다는데 장보기는 왜 여전히 비싸요?',
  '엄마가 병원 가는 버스가 바뀐다는데 뭘 확인해요?',
  '이사비를 지원한다는데 저도 신청할 수 있어요?',
] as const;

export const LIFE_EDITORS = ['mincheol', 'haeun', 'junseo', 'soyul', 'penguin'] as const;
export type LifeEditor = typeof LIFE_EDITORS[number];

export function isLifeId(id: string) {
  return /^life-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
}

export function recommendLifeEditor(question: string): LifeEditor {
  if (/신청|이사비|지원(?:금|사업|한다)|대상|시행|몇\s*번\s*버스|노선|정류장|기한/.test(question)) return 'junseo';
  if (/장보기|장바구니|체감|일상|마트/.test(question)) return 'soyul';
  if (/몇\s*퍼센트|%|상승률|전망|수치|통계/.test(question)) return 'mincheol';
  if (/당사자|주민|입장|반응|사람들/.test(question)) return 'haeun';
  if (/버스|병원|생활|물가|교통/.test(question)) return 'soyul';
  return 'penguin';
}

const normalized = (text: string) => text.replace(/[\s?!.,？]/g, '');

export function lifeOpeningReply(question: string, history: Msg[]): Msg | undefined {
  if (history.length) return undefined;
  const plain = normalized(question);
  if (/^물가상승률(?:이|은)?(?:낮아졌|내렸|떨어졌).*장(?:보기|바구니).*왜.*비싸/.test(plain) && !/\d/.test(plain)) {
    return {
      role: 'editor',
      text: '물가 상승률이 낮아졌다는 건 가격이 오르는 속도가 느려졌다는 뜻이에요. 예를 들어 1만 원이 10% 올라 1만 1000원이 된 뒤, 2% 더 오르면 1만 1220원이 돼요. 상승률은 낮아져도 장바구니에 내는 돈은 늘 수 있어요.',
    };
  }
  if (/버스/.test(question) && /바뀌|바뀐|바뀔|달라|개편|변경/.test(question) && !/\d+\s*번|\d+\s*번대|\d+\s*노선/.test(question)) {
    return { role: 'editor', text: '평소 내리는 정류장이 그대로인지와 바뀌는 날짜부터 보면 돼요. 어느 지역의 몇 번 버스인가요?' };
  }
  if (plain === normalized(LIFE_EXAMPLES[2]) || /^(?:청년)?이사비(?:를)?지원(?:을)?(?:받을수있나요|받을수있어요|대상인가요)$/.test(plain)) {
    return { role: 'editor', text: '이사비 지원은 지역마다 신청 대상과 기간이 달라요. 어느 시·군·구의 사업을 보셨나요?' };
  }
  return undefined;
}
