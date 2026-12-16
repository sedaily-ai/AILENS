// 대화 응답 클라이언트 경계. 지금은 데모 구현만 있고, 백엔드가 붙으면 같은 인터페이스의 구현을 바꿔 끼운다.
// 화면 컴포넌트는 이 인터페이스만 알고, 응답이 고정 시안인지 실제 API인지 모른다.
import { DEMO_REPLIES, matchDemoReply, type DemoReply } from '../data/demoReplies';

export type ChatTurnInput = {
  /** 이용자가 입력한 문장 또는 누른 칩의 문구 */
  text: string;
  /** 추천 칩을 눌렀으면 그 칩이 가리키는 응답 id */
  replyId?: string;
};

export interface ChatClient {
  send: (input: ChatTurnInput) => Promise<DemoReply>;
}

const DEMO_DELAY_MS = 650;

export const demoChatClient: ChatClient = {
  send: ({ text, replyId }) =>
    new Promise((resolve) => {
      const id = replyId ?? matchDemoReply(text);
      window.setTimeout(() => resolve(DEMO_REPLIES[id] ?? DEMO_REPLIES.fallback), DEMO_DELAY_MS);
    }),
};
