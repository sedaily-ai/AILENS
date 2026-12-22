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
}

/** 에디터가 지금 이야기 중인 주제 — 사안 하나와 그 에디터가 먼저 꺼내는 한 줄. */
export interface EditorTopic { storyId: string; line: string }
export type EditorTopics = Record<string, EditorTopic>;

export type TalkScene = 'spring' | 'winter';
