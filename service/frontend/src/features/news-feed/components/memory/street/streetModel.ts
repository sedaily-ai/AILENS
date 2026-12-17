// 그날의 거리 — 데이터와 장면 인터페이스. 장면(StreetScene)은 이 인터페이스만 지키면 외부 실사 3D 씬으로 바꿔 끼울 수 있다.
export const STREET_DATE = '2009-11-28';
export const STREET_TOTAL = 3;

export type StreetSpotId = 'line' | 'kiosk' | 'postbox';

/** 장면에 놓이는 핀 하나. position 은 월드 좌표(m, 지면 y=0), radius 안으로 걸어 들어오면 활성화된다. */
export interface StreetSceneSpot {
  id: StreetSpotId;
  label: string;
  position: [number, number, number];
  radius: number;
}

/** 장면 컴포넌트가 받는 값 — 외부 실사 3D 씬도 같은 props 를 구현하면 된다. */
export interface StreetSceneProps {
  indoor?: boolean;
  walkRequest?: number;
  district?: { name: string; sign: string; headline: string; time: string; voice: string };
  onMemory?: (text: string) => void;
  spots: readonly StreetSceneSpot[];
  /** 스탬프를 이미 찍은 핀. */
  collected: readonly string[];
  /** 지금 카드가 열려 있는 핀. */
  activeId: string | null;
  /** 핀에 가까이 가거나(true=근접) 눌렀을 때, 또는 멀어져 닫힐 때 부른다. */
  onSelectSpot: (id: 'iphone' | 'newsstand' | 'postbox') => void;
  onLeaveSpot: () => void;
}

export const STREET_SPOTS: readonly StreetSceneSpot[] = [
  { id: 'line', label: '대리점 앞 긴 줄', position: [-2, 2.6, -5.5], radius: 6.5 },
  { id: 'kiosk', label: '서울경제 가판대', position: [5, 3.35, 10.6], radius: 5 },
  { id: 'postbox', label: '추억 우체통', position: [10, 2, -4.4], radius: 4.5 },
];

/** 핀마다 아래 카드에 나오는 글. 기사 제목과 요약은 그날의 실제 서울경제 기사로 채우고, 못 받으면 아래 값을 쓴다. */
export interface StreetCardCopy {
  icon: string;
  place: string;
  kicker: string;
  fallbackTitle: string;
  fallbackBody: string;
  keywords: string[];
}
export const STREET_COPY: Record<StreetSpotId, StreetCardCopy> = {
  line: {
    icon: '📱',
    place: '대리점 앞 긴 줄',
    kicker: 'SHOW 대리점 · 아이폰 3GS',
    fallbackTitle: '“아이폰 3GS, 국내 첫 상륙”',
    fallbackBody:
      '11월 28일 KT를 통해 아이폰 3GS가 국내에 출시됐다. 대리점 앞에는 구매 행렬이 이어졌고, 스마트폰 시대의 개막을 알렸다.',
    keywords: ['아이폰', '스마트폰', 'KT', '출시'],
  },
  kiosk: {
    icon: '📰',
    place: '서울경제 가판대',
    kicker: '그날의 서울경제 1면',
    fallbackTitle: '그날의 1면 톱기사',
    fallbackBody: '가판대에는 이날 아침 신문이 쌓여 있었다.',
    keywords: ['1면', '신문', '가판대'],
  },
  postbox: {
    icon: '✉️',
    place: '추억 우체통',
    kicker: '이 거리의 추억 한 줄',
    fallbackTitle: '그날, 나는 어디서 무엇을 하고 있었나요?',
    fallbackBody: '이 우체통에 그날의 기억을 한 줄 남긴다고 생각해 보세요. 내 1면의 사연이 됩니다.',
    keywords: ['추억', '사연', '나만의 1면'],
  },
};
