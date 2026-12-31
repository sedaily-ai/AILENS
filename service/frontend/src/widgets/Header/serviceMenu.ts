import { EDITORS } from '@ailens/domain';
import { MEMORY_PATHS } from '@/features/news-feed/components/memory/data/memoryRoutes';
import { LIVING_HOME } from '@/shared/constants/living';

export interface ServiceMenu {
  key: string;
  label: string;
  href: string;
  /** Next 화면이 아닌 문서라 새로 불러온다. */
  document?: boolean;
  subs: { label: string; href: string; document?: boolean }[];
}

/** 헤더의 서비스 탭(레터·그때 그 시절·에디터 톡·MY LENS)의 하위 화면. 헤더에 마우스를 올리면 기사 분류와 함께 펼쳐진다. 순서는 headerTabs.ts와 같다. */
export const SERVICE_MENU: ServiceMenu[] = [
  {
    key: 'letter', label: '레터', href: '/letter',
    subs: EDITORS.map((e) => ({ label: e.name, href: `/letter?editor=${e.id}` })),
  },
  {
    key: 'timemachine', label: '그때 그 시절', href: MEMORY_PATHS.maker,
    subs: [
      { label: '내 생일 신문', href: MEMORY_PATHS.maker },
      { label: '20년 전 오늘', href: MEMORY_PATHS.memories },
      { label: '그 시절 카드 뉴스', href: MEMORY_PATHS.cards },
      { label: '그 시절 이야기', href: MEMORY_PATHS.collections },
      { label: '내 보관함', href: MEMORY_PATHS.drawer },
    ],
  },
  {
    key: 'character-chat', label: '에디터 톡', href: '/character-chat',
    // 지금 대화할 수 있는 에디터(features/character-chat의 OPEN_IDS와 같다).
    subs: [['mincheol', '민철'], ['haeun', '하은'], ['junseo', '준서'], ['soyul', '소율']].map(([id, name]) => ({
      label: `${name} · ${EDITORS.find((e) => e.id === id)?.nickname ?? '에디터'}`, href: `/character-chat?v=char&e=${id}`,
    })),
  },
  {
    key: 'mylens', label: 'MY LENS', href: LIVING_HOME, document: true,
    subs: [
      { label: '오늘의 나', href: LIVING_HOME, document: true },
      { label: '일본 여행 · 환전', href: `${LIVING_HOME}?topic=fx&card=fx-jpy`, document: true },
      { label: '방어 위판가', href: `${LIVING_HOME}/yellowtail`, document: true },
      { label: '내 서랍', href: '/my-lens?tab=archive' },
    ],
  },
];
