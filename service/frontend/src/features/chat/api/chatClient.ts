// 대화 응답 클라이언트 경계. 지금은 데모 구현만 있고, 백엔드가 붙으면 같은 인터페이스의 구현을 바꿔 끼운다.
// 화면 컴포넌트는 이 인터페이스만 알고, 응답이 고정 시안인지 실제 API인지 모른다.
import { CMS_API_URL } from '@/shared/config/apiClient';
import { authFetch, NotSignedInError } from '@/shared/lib/auth/authFetch';
import { DEMO_REPLIES, matchDemoReply, type DemoEvidence, type DemoReply } from '../data/demoReplies';
import type { ReportDoc } from '../lib/report';

export type ChatTurnInput = {
  /** 이용자가 입력한 문장 또는 누른 칩의 문구 */
  text: string;
  /** 추천 칩을 눌렀으면 그 칩이 가리키는 응답 id */
  replyId?: string;
  /** 이어 묻는 질문을 위해 직전 대화(사용자·답변 문장)를 함께 보낸다. */
  history?: { role: 'user' | 'assistant'; content: string }[];
  /** 직전 답변의 근거 카드 — 이어 묻는 질문의 근거로 다시 쓴다. */
  prevEvidence?: DemoEvidence[];
  /** 읽고 있는 기사. 보내면 서버가 그 기사를 근거 1순위로 고정한다. */
  story?: { id: string; title: string };
  /** 로그인하지 않은 방문자의 기기 값. 보내면 서버가 이 값으로 무료 질문 횟수를 센다(AI LENS 창에서만 쓴다). */
  guestId?: string;
};

export interface ChatClient {
  send: (input: ChatTurnInput) => Promise<DemoReply>;
  /** 모은 근거 기사로 보고서 초안을 받는다. 없으면 화면이 고정 틀로 만든다. 실패하면 null. */
  report?: (evidence: DemoEvidence[]) => Promise<ReportDoc | null>;
}

const DEMO_DELAY_MS = 650;

export const demoChatClient: ChatClient = {
  send: ({ text, replyId }) =>
    new Promise((resolve) => {
      const id = replyId ?? matchDemoReply(text);
      window.setTimeout(() => resolve(DEMO_REPLIES[id] ?? DEMO_REPLIES.fallback), DEMO_DELAY_MS);
    }),
};

const FAILURE_REPLY: DemoReply = {
  text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.',
  notice: '연결 오류 · 답변을 만들지 못했어요.',
  chips: [{ label: '다시 물어보기', next: 'intro' }],
};

const BUSY_REPLY: DemoReply = {
  text: '지금 요청이 몰려 있어요. 잠시 뒤 다시 물어봐 주세요.',
  notice: '요청 제한 · 잠시 후 다시 시도해 주세요.',
  chips: [{ label: '다시 물어보기', next: 'intro' }],
};

// 실제 백엔드(lens-cms-api의 /api/v2/lens-chat) 구현. 칩의 응답 id는 시안용이라 쓰지 않고, 문구를 그대로 질문으로 보낸다.
// 백엔드가 근거 없는 답을 만들지 않으므로(근거 0건이면 notice) 응답을 그대로 화면에 올린다.
// 대화·보고서 API는 로그인한 사용자만 쓴다 — authFetch가 Cognito ID 토큰을 Bearer로 붙인다. 로그인이 풀렸거나 토큰이 만료돼 401이 오면 다시 로그인하라고 안내한다.
const LOGIN_REPLY: DemoReply = {
  text: '로그인이 풀렸어요. 다시 로그인하시면 이어서 답해 드려요.',
  notice: '로그인 필요 · 로그인 후 다시 물어봐 주세요.',
  chips: [],
};

const GUEST_LOGIN_REPLY: DemoReply = {
  text: '로그인하시면 이어서 답해 드려요.',
  notice: '로그인 필요 · 로그인 후 다시 물어봐 주세요.',
  chips: [],
};

/** 로그인 없이 보낸 질문이 401을 받았을 때. 횟수를 다 쓴 경우에만 서버가 guest_remaining: 0 을 준다. */
async function guestLoginReply(res: Response): Promise<DemoReply> {
  const data = (await res.json().catch(() => null)) as { guest_remaining?: number } | null;
  return data?.guest_remaining === 0
    ? { ...GUEST_LOGIN_REPLY, text: '무료 질문을 모두 쓰셨어요. 로그인하시면 이어서 답해 드려요.', guestRemaining: 0 }
    : GUEST_LOGIN_REPLY;
}

export const httpChatClient: ChatClient = {
  send: async ({ text, history, prevEvidence, story, guestId }) => {
    try {
      const res = await authFetch(`${CMS_API_URL}/api/v2/lens-chat`, {
        method: 'POST',
        requireAuth: !guestId,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history, prev_evidence: prevEvidence, ...(story && { story_id: story.id, story_title: story.title }), ...(guestId && { guest_id: guestId }) }),
      });
      if (res.status === 401) return guestId ? guestLoginReply(res) : LOGIN_REPLY;
      if (res.status === 429) return BUSY_REPLY;
      if (!res.ok) return FAILURE_REPLY;
      const data = (await res.json()) as Partial<DemoReply> & { guest_remaining?: number };
      if (typeof data.text !== 'string') return FAILURE_REPLY;
      return { text: data.text, evidence: data.evidence, notice: data.notice, chips: data.chips ?? [], steps: data.steps, angles: data.angles, guestRemaining: data.guest_remaining };
    } catch (e) {
      return e instanceof NotSignedInError ? LOGIN_REPLY : FAILURE_REPLY;
    }
  },
  report: async (evidence) => {
    try {
      const res = await authFetch(`${CMS_API_URL}/api/v2/lens-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evidence }),
      });
      if (!res.ok) return null;
      const doc = (await res.json()) as ReportDoc;
      return Array.isArray(doc.sections) && Array.isArray(doc.sources) ? doc : null;
    } catch {
      return null;
    }
  },
};
