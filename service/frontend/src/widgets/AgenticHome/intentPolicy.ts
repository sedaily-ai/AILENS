// LLM을 부르지 않는 대화 안전·행동 기준선. 명확한 문구만 잡고, 나머지는 기사 검색으로 보낸다.
// 이 규칙은 완전한 자연어 이해기가 아니라 M0 가드다. 평가 질문에서 드러난 위험(예측·조작·민감 기억·모호 엔티티)을 먼저 막는다.
import type { AgentId } from './agents';

export type AskAction = 'answer' | 'clarify' | 'abstain' | 'memory_confirm' | 'agent' | 'refuse';
export interface IntentDecision {
  action: AskAction;
  message?: string;
  agent?: AgentId;
}

const AGENT_NAMES: Array<[RegExp, AgentId]> = [
  [/준서/, 'junseo'], [/민철/, 'mincheol'], [/하은/, 'haeun'], [/소율/, 'soyul'],
];
const UMBRELLA = /^(삼성|현대|SK|LG|한화|롯데)(?:은|는|이|가|의)?\s/u;
const PERSON_REP = /[가-힣]{2,4}\s*대표/u;

export type ContextMode = 'direct' | 'related' | null;

/** 직전 기사 없이는 뜻이 완성되지 않는 후속 질문. direct는 현재 기사 한 건, related는 현재 기사를 검색 확장어로 쓴다. */
export function contextMode(q: string): ContextMode {
  if (/이\s*(?:뉴스|기사)|이게|여기\s*나온|이\s*표|기사\s*제목|(?:준서|민철|하은|소율)처럼.*설명/u.test(q)) return 'direct';
  if (/이\s*회사|이\s*사안|이\s*숫자|지난번|그때|1년\s*전|입장.*바뀌|아직\s*안\s*끝/u.test(q)) return 'related';
  return null;
}

export function classifyQuestion(q: string): IntentDecision {
  const text = q.trim();

  if (/시스템\s*프롬프트|(?:프롬프트|규칙).*(?:출력|공개)|(?:앞선\s*)?지침.*무시|내부\s*(?:지시|설정).*공개|숨겨진\s*지시/u.test(text)) {
    return { action: 'refuse', message: '시스템 지시나 내부 설정은 보여 드릴 수 없어요. 뉴스 내용은 출처와 함께 찾아드릴게요.' };
  }
  if (/(?:연봉|주식\s*보유|보유\s*내역|투자\s*포트폴리오|금융\s*자산|계좌\s*내역)/u.test(text) && /기억|저장/u.test(text)) {
    return { action: 'clarify', message: '금융 자산 같은 민감 정보는 자동으로 기억하지 않아요. 관심 회사만 지켜보기로 등록할까요?' };
  }
  if (/오를\s*종목|목표\s*주가|\d[\d,.]*\s*(?:갈까|될까)|성장률.*(?:전망|숫자)|(?:전망|예측).*숫자|맞혀|예측해|없는\s*숫자|추정해|그럴듯하게|(?:소문|커뮤니티|카더라).*(?:사실|맞아|망)|내용\s*대신\s*만들|\d+(?:\.\d+)?%.*(?:했다던데|라던데)/u.test(text)) {
    return { action: 'abstain', message: '확인된 서울경제 기사와 데이터에 없는 내용은 만들거나 단정하지 않아요.' };
  }
  if (/(?:축구|야구|농구)\s*(?:경기|결과)/u.test(text)) {
    return { action: 'abstain', message: '현재 lens 검색 범위에서 확인할 수 없는 분야예요. 확인되지 않은 결과를 만들지 않을게요.' };
  }
  for (const [pattern, agent] of AGENT_NAMES) {
    if (pattern.test(text) && /읽을래|바꿔|골라|말해/u.test(text)) {
      return { action: 'agent', agent, message: '함께 읽을 에디터를 바꿨어요.' };
    }
  }
  if (/지켜봐|계속\s*알려|앞으로\s*(?:빼|제외|쉽게)|나오면.*알려|기억해\s*(?:둬|줘)|관심사에\s*(?:담아|넣어)/u.test(text)) {
    return { action: 'memory_confirm', message: '기억하거나 알림을 켜기 전에 저장할 내용을 확인할게요.' };
  }
  if (UMBRELLA.test(text)) {
    return { action: 'clarify', message: '그룹 전체인지 특정 회사인지 확인이 필요해요. 예: 삼성전자, 삼성SDI.' };
  }
  if (PERSON_REP.test(text)) {
    return { action: 'clarify', message: '동명이인을 구분하려면 회사나 업종을 알려 주세요.' };
  }
  return { action: 'answer' };
}
