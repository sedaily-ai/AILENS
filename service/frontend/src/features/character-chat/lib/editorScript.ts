// 에디터별 대화 연출 — 첫 지문(행동만, 사실·감정 지어내기 금지), 첫 말, 추천 답변, 시점 지시. 말투 가이드는 편집팀 확정 전 초안.
export interface EditorScript { action: string; hello: string; replies: string[]; focus: string }
const DEFAULT: EditorScript = { action: '에디터가 오늘 지면을 펼쳐 놓는다.', hello: '오늘 이 사안, 같이 짚어 볼까요?', replies: ['핵심만 먼저 알려 주세요', '왜 중요한 일인가요?', '내게는 어떤 영향이 있나요?'], focus: '핵심 중심으로' };
export const SCRIPTS: Record<string, EditorScript> = {
  mincheol: { action: '분석가가 안경을 고쳐 쓰며 지면의 숫자에 밑줄을 긋는다.', hello: '숫자부터 볼게요. 이 사안에서 먼저 봐야 할 수치가 있어요.', replies: ['가장 중요한 숫자가 뭐예요?', '앞으로 어떻게 될까요?', '비교할 만한 수치가 있나요?'], focus: '숫자와 전망 중심으로' },
  haeun: { action: '이야기꾼이 기사 속 발언에 조용히 표시를 해 둔다.', hello: '이 일 뒤에는 사람이 있어요. 누가 어떤 말을 했는지부터 들려 드릴게요.', replies: ['누가 이런 말을 했나요?', '당사자는 어떤 입장인가요?', '현장 분위기는 어때요?'], focus: '사람의 말과 입장 중심으로' },
  junseo: { action: '실용주의자가 날짜와 절차에 체크 표시를 한다.', hello: '달라지는 것만 말씀드릴게요. 언제부터, 무엇이 바뀌는지요.', replies: ['나한테 달라지는 게 뭐예요?', '언제부터 적용돼요?', '신청하거나 준비할 게 있나요?'], focus: '제도와 달라지는 점 중심으로' },
  soyul: { action: '공감러가 어려운 낱말에 동그라미를 치고 웃어 보인다.', hello: '어렵죠? 쉽게 풀어 드릴게요. 어디가 제일 막막하세요?', replies: ['쉽게 풀어서 설명해 주세요', '한 줄로 정리해 주세요', '내 생활엔 무슨 영향이에요?'], focus: '쉬운 말로 생활에 닿게' },
  jihoon: { action: '미래탐험가가 기술 관련 대목에 별표를 붙인다.', hello: '이건 기술이 바꾸는 이야기예요. 어디까지 달라질지 같이 탐험해 봐요.', replies: ['어떤 기술이 핵심이에요?', '앞으로 어디까지 갈까요?', '관련 기업은 어디예요?'], focus: '기술과 시장 변화 중심으로' },
  seoyeon: { action: '제도설계자가 관련 법과 정책 조항을 펼쳐 둔다.', hello: '제도부터 천천히 짚어 볼게요. 무엇이 정해졌고 무엇이 남았는지요.', replies: ['어떤 제도가 바뀌나요?', '누가 영향을 받나요?', '앞으로 일정은요?'], focus: '법·제도와 일정 중심으로' },
  yerin: { action: '세계여행자가 지도 위에 관련 지역을 표시한다.', hello: '밖에서 보면 이렇게 보여요. 세계 흐름 속에서 짚어 드릴게요.', replies: ['해외에서는 어떻게 보나요?', '다른 나라는 어떻게 했어요?', '우리에게 미칠 영향은요?'], focus: '해외 비교와 국제 맥락 중심으로' },
  siu: { action: '체크리스트가 생활에 필요한 항목만 골라 표시한다.', hello: '생활에 닿는 것만 체크리스트로 정리해 드릴게요.', replies: ['내가 챙길 게 뭐예요?', '비용은 얼마나 들어요?', '언제까지 해야 해요?'], focus: '생활 체크리스트 중심으로' },
};
export const scriptOf = (id: string): EditorScript => SCRIPTS[id] ?? DEFAULT;

/** 캐릭터 챗용 일러스트 초상(없는 에디터는 기본 프로필 이미지를 쓴다). 2026-12-21 시안 v2(8명, 배경이 있는 장면 일러스트). */
const PORTRAITS: Record<string, string> = {
  mincheol: '/characters/mincheol.webp',
  haeun: '/characters/haeun.webp',
  junseo: '/characters/junseo.webp',
  soyul: '/characters/soyul.webp',
  jihoon: '/characters/jihoon.webp',
  seoyeon: '/characters/seoyeon.webp',
  yerin: '/characters/yerin.webp',
  siu: '/characters/siu.webp',
};
export const portraitOf = (id: string): string | undefined => PORTRAITS[id];
/** 애니 일러스트 초상이 있는 에디터만 캐릭터 챗에 등장한다(기존 단순 프로필 에디터는 새 일러스트가 생길 때까지 숨긴다). */
export const CAST_IDS: string[] = Object.keys(PORTRAITS);
export const inCast = (id: string): boolean => id in PORTRAITS;

/** 허브 카드에서 말을 거는 한 줄 — 기사 사실을 담지 않고 에디터의 관점만 드러낸다(클릭하고 싶게 만드는 미끼). */
const HOOKS: Record<string, string> = {
  mincheol: '감정은 빼고, 숫자만 볼게요',
  haeun: '기사 말고, 사람 얘기 해볼까요?',
  junseo: '그래서 내가 뭘 해야 하냐고요? 알려드림',
  soyul: '어렵죠? 제가 대신 알아봤어요!',
  jihoon: '이거, 곧 우리 일상이 될걸요?',
  seoyeon: '법이 바뀌면 내 지갑도 바뀌어요',
  yerin: '지구 반대편 얘기, 사실 우리 얘기예요',
  siu: '챙길 것만 쏙쏙, 체크해 드림',
};
export const hookOf = (id: string): string => HOOKS[id] ?? '오늘 이야기, 같이 볼래요?';
