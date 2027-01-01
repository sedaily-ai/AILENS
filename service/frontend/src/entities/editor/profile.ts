import { EDITORS } from '@ailens/domain';
import { designs } from './designs';

/** 화면에 쓰는 에디터 이름. 메인과 에디터 톡이 '민철 · 분석가'로 똑같이 부른다. 이름이 없는 캐릭터(길잡이 등)는 별명만 쓴다. */
export function editorLabel(id: string): string {
  const nickname = EDITORS.find((e) => e.id === id)?.nickname ?? '';
  return [designs[id]?.name, nickname].filter(Boolean).join(' · ');
}

/** 에디터를 소개하는 한 줄. 기사 사실을 담지 않고 관점만 드러낸다. */
const HOOKS: Record<string, string> = {
  penguin: '오늘 뭐부터 볼지, 같이 골라요',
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

/** 메인에 있는 에디터 톡 구역. 대화방에서 돌아올 자리다. */
export const HOME_EDITORS = '/#home-editors';
/** 그 에디터가 선택된 에디터 톡 첫 화면. */
export const talkHref = (editor: string) => `/character-chat?e=${editor}`;
/** 메인에서 누른 문장으로 여는 대화방. line은 그 에디터가 고른 문장의 순서(0부터). */
export const talkRoomHref = (editor: string, storyId: string, line: number) =>
  `/character-chat/room?${new URLSearchParams({ v: 'room', s: storyId, e: editor, o: String(line + 1), from: 'home' })}`;
