// lens의 세계관: 네 명의 에디터(MBTI 그룹 대표)가 같은 기사를 각자의 시선으로 전한다.
// 새 홈에서는 이 에디터를 "함께 읽을 에이전트"로 고른다. 지금은 말투를 만들어 내지 않고, 고른 에디터에 따라
// ① 어울리는 분야의 기사를 앞에 두고 ② 기사 카드를 그 에디터가 먼저 보여 주는 겹으로 열고 ③ 한 줄 인사를 붙인다.
// 에디터의 말투로 답을 쓰는 단계(LLM)는 다음에 붙인다. 정본: docs/design-system/characters/spec_characters.txt.
export type AgentId = 'junseo' | 'mincheol' | 'haeun' | 'soyul';
export type LayerId = 'news' | 'context' | 'data' | 'story' | 'me';

export interface Agent {
  id: AgentId;
  name: string;
  role: string;
  /** 사이트에 올라간 일러스트(public/editors). */
  img: string;
  /** 이 에디터의 시그니처 분야(lens.category 라벨). 해당 기사를 앞에 둔다. */
  categories: string[];
  /** 기사 카드를 열 때 먼저 보여 주는 겹. */
  firstLayer: LayerId;
  /** 답변 앞에 붙는 한 줄(에디터의 철학에서). */
  greeting: string;
}

export const AGENTS: Agent[] = [
  { id: 'junseo', name: '준서', role: '팩트 큐레이터', img: '/editors/istj.webp', categories: ['금융', '증시', '시그널', '산업', '경제'], firstLayer: 'news', greeting: '결론부터 갈게요.' },
  { id: 'mincheol', name: '민철', role: '전략 분석 에디터', img: '/editors/intj.webp', categories: ['경제', '산업', '정치', '금융·정책'], firstLayer: 'context', greeting: '구조만 짚을게요.' },
  { id: 'haeun', name: '하은', role: '오피니언 에디터', img: '/editors/infp.webp', categories: ['사회', '문화', '국제'], firstLayer: 'story', greeting: '숫자 뒤에 있는 사람 이야기를 같이 읽어요.' },
  { id: 'soyul', name: '소율', role: '트렌드 캐스터', img: '/editors/esfp.webp', categories: ['문화', '사회', '부동산'], firstLayer: 'me', greeting: '가볍게 시작해 볼게요!' },
];

export const DEFAULT_AGENT: AgentId = 'junseo';

export function agentOf(id: string | null | undefined): Agent {
  return AGENTS.find((a) => a.id === id) ?? AGENTS[0];
}
