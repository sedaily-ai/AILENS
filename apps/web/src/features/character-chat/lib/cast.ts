import { EDITORS } from '@ailens/domain';
import { hookOf } from '@/entities/editor';
import { inCast, isOpen, personaOf, scriptOf } from './editorScript';

/** 캐릭터 챗에 등장하는 캐릭터 한 명 — 에디터(도메인)와 길잡이(펭귄) 같은 특별 캐릭터를 같은 모양으로 다룬다.
 *  캐릭터가 늘어나면 이 목록(과 editorScript 의 대본·초상)만 늘리면 허브·칩·홈 줄이 그대로 따라온다. */
export interface CastMember {
  id: string;
  nickname: string;
  role: string;
  image: string;
  tone: { bg: string; fg: string };
  voice?: string;
  /** 음성이 읽는 대본 — 화면에 같은 글을 보여 주어 듣는 말과 보이는 말이 같게 한다. */
  voiceText?: string;
  /** 오늘 지면 전체를 안내하는 길잡이 캐릭터(분야 에디터와 달리 특정 분야 사안을 맡지 않는다). */
  guide?: boolean;
  /** 아직 열리지 않은 캐릭터 — 목록에는 흐리게 보이지만 누를 수 없다. */
  soon?: boolean;
}

// 길잡이 — 이름은 미정이라 "펭귄"으로 표시한다(확정되면 nickname 만 바꾼다). "펭수"는 쓰지 않는다.
const GUIDES: CastMember[] = [
  { id: 'penguin', nickname: '펭귄', role: '오늘 지면 길잡이', image: '/mascot/idle.webp', tone: { bg: '#e8f1fb', fg: '#1d4f8f' }, guide: true,
    // 자기소개 대본(A안 확정). 음성 mp3 를 /editors/voice/penguin.mp3 로 두면 아래 voice 한 줄만 켜면 된다 — 말풍선은 voice 가 있을 때 이 대본을 보여 준다.
    voiceText: '안녕하세요. 저는 오늘 지면을 안내하는 펭귄이에요.\n\n어디부터 볼지 모르겠을 땐 불러 주세요. 딱 맞는 에디터를 소개해 드릴게요.',
    // voice: '/editors/voice/penguin.mp3',
  },
];

export const CAST: CastMember[] = [
  ...GUIDES,
  ...EDITORS.filter((e) => inCast(e.id)).map((e) => ({ id: e.id, nickname: e.nickname, role: e.role, image: e.image ?? '', tone: e.tone, voice: e.voice, voiceText: e.intro, soon: !isOpen(e.id) })),
];
/** 지금 대화할 수 있는 캐릭터만. */
export const OPEN_CAST: CastMember[] = CAST.filter((c) => !c.soon);
export const castOf = (id: string): CastMember | undefined => CAST.find((c) => c.id === id);

/** 홈 질문창에서 캐릭터를 골랐을 때 보여줄 인사와 예시 질문. */
export const homePitchOf = (id: string) => ({ greet: personaOf(id).greet, chips: scriptOf(id).replies, hook: hookOf(id) });
