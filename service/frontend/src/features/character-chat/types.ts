export interface ChatStory {
  id: string;
  headline: string;
  deck: string;
  category: string;
  photo: string | null;
  bullets: string[];
  mainEditor: string;
  date?: string;
  hasAudio?: boolean;
  /** 이 기사의 내용으로 답할 수 있는 질문 세 개. */
  questions?: string[];
}

/** 에디터가 지금 이야기 중인 주제 — 사안 하나와 그 에디터가 먼저 꺼내는 한 줄. */
export interface EditorTopic { storyId: string; line: string }
export type EditorTopics = Record<string, EditorTopic>;

/** 에디터가 오늘 기사에서 고른 문장. 메인 화면의 카드와 같다. */
export interface TalkPick { storyId: string; title: string; href: string; line: string; day?: string }
export type TalkPicks = Record<string, TalkPick[]>;

export type TalkScene = 'spring' | 'winter';
