import type { ChatStory } from '../types';

const perspectives = [
  {
    editor: 'mincheol', label: '숫자와 전망',
    pattern: /\d[\d,.]*\s*(?:%|퍼센트|조|억|만|원|달러|배|포인트|명|건|곳|개월)|전망|예상|추정/gu,
    question: '이 기사에서 가장 중요한 숫자나 전망은 무엇인가요?',
  },
  {
    editor: 'haeun', label: '사람의 목소리',
    pattern: /“[^”]+”|"[^"]+"|말했|밝혔|호소했|주민|당사자|환자|노동자|소비자|가족/gu,
    question: '이 일에 관련된 사람들은 어떤 입장인가요?',
  },
  {
    editor: 'junseo', label: '달라지는 점',
    pattern: /시행|도입|\d{1,2}월부터|지원|신청|접수|절차|개정|확대|인상|인하|폐지|한도|수수료/gu,
    question: '언제부터 무엇이 달라지고, 제가 챙길 건 무엇인가요?',
  },
  {
    editor: 'soyul', label: '생활에 미치는 영향',
    pattern: /물가|장바구니|가계|월세|전세|대출|생활|교통|출근|병원|요금|주거|내 집|보험료|월급|할인/gu,
    question: '이 소식이 일상에 어떤 영향을 주나요?',
  },
] as const;

export function perspectivesOf(story: ChatStory) {
  const headline = story.headline.replace(/\s+/g, ' ').trim().replace(/[.!?]$/, '');
  const candidates = [...new Set([...story.bullets, story.deck].map(line => line.replace(/\s+/g, ' ').trim()))]
    .filter(line => line.length >= 12 && !line.endsWith('…') && line.replace(/[.!?]$/, '') !== headline);
  // 지면 문장이 모자라면 관점에 맞는 질문을 보여 준다. 같은 문장을 여러 에디터에게 붙이지 않는다.
  const ranked = perspectives.map(perspective => candidates
    .map(line => ({ line, score: [...line.matchAll(perspective.pattern)].length }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score));
  const selections: (string | undefined)[] = [];
  const used = new Set<string>();
  const order = ranked.map((choices, index) => ({ choices, index }))
    .sort((a, b) => a.choices.length - b.choices.length);
  for (const { choices, index } of order) {
    const pick = choices.find(item => !used.has(item.line));
    if (!pick) continue;
    selections[index] = pick.line;
    used.add(pick.line);
  }
  return perspectives.map(({ editor, label, question }, index) => ({
    editor, label, question, excerpt: selections[index],
  }));
}
