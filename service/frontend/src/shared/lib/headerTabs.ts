/**
 * 공통 헤더 탭 정의 — 모든 페이지에서 같은 순서·라벨·URL 보장.
 * 새 탭 추가/순서 변경 시 이 파일 한 곳만 수정.
 */

import { LIVING_HOME } from '@/shared/constants/living';
import { ECON_CATEGORIES } from '@ailens/domain';

export type HeaderTabKey =
  | 'markets'
  | 'property'
  | 'economy'
  | 'finance'
  | 'industry'
  | 'politics'
  | 'national'
  | 'international'
  | 'culture'
  | 'letter'
  | 'words'
  | 'timemachine'
  | 'character-chat'
  | 'mylens'
  | 'timeline'
  | 'games'
  | 'archive';

export interface HeaderTab {
  key: HeaderTabKey;
  label: string;
  href: string;
  active?: boolean;
  // 'more': 콘텐츠 브라우징이 아닌 부가 기능(타임라인/게임). Header.tsx가 데스크톱 1차 줄에서 이 값을 가진 탭을 뺀다.
  tier?: 'core' | 'more';
  /** 외부 사이트 링크면 true — 새 탭으로 연다. */
  external?: boolean;
  /** 'service': 기사 분류가 아닌 서비스·기능 탭. Header가 분류 탭과 구분선으로 나눈다. 생략하면 분류(news). */
  section?: 'news' | 'service';
}

export function buildHeaderTabs(active?: HeaderTabKey): HeaderTab[] {
  return [
    // 상단 탭은 주제 기준 9개 카테고리(tier 'core')다. 정의는 shared/constants/econCategories.ts 한 곳이며,
    // admin/frontend의 ECON_CATEGORIES와 같은 목록이지만 별도 Next.js 앱이라 의도적으로 중복한다.
    // "시선" 탭은 상단 nav에 두지 않는다(/lens 페이지와 홈 "오늘의 이슈, 4가지 시선" 섹션은 유지).
    // /letters, /column 아카이브 목록과 /letters/[id]·/letters/view 상세는 모두 /lens 또는 해당 기사로 영구 리다이렉트된다(next.config.ts, redirectToLensArticle.ts).
    ...ECON_CATEGORIES.map((c) => ({
      key: c.slug as HeaderTabKey,
      label: c.label,
      href: `/${c.slug}`,
      active: active === c.slug,
      tier: 'core' as const,
    })),
    // 레터 탭(모아쓰기 레터, 2026-10-09 목업): 분류 탭 바로 뒤에 둔다. 발행 기능이 붙기 전까지 화면 확정용.
    { key: 'letter', label: '레터', href: '/letter', active: active === 'letter', tier: 'core' as const, section: 'service' as const },
    // 타임머신 탭(2026-11-20): 발행된 타임머신 인터랙티브 콘텐츠 목록(/timemachine). 콘텐츠 정의는 widgets/TimemachinePage/contents.ts.
    { key: 'timemachine', label: '그때 그 시절', href: '/timemachine', active: active === 'timemachine', tier: 'core' as const, section: 'service' as const },
    // 캐릭터 챗(2026-12-21 시안): 에디터 캐릭터와 오늘 지면을 기사 근거로 이야기하는 목적지(/character-chat).
    { key: 'character-chat', label: '에디터 톡', href: '/character-chat', active: active === 'character-chat', tier: 'core' as const, section: 'service' as const },
    { key: 'mylens', label: 'MY LENS', href: LIVING_HOME, active: active === 'mylens', tier: 'core' as const, section: 'service' as const },
    // 부가 기능 탭(tier 'more')은 Header.tsx의 "더보기" 드롭다운으로 묶인다.
    // '내 서랍' 탭은 노출하지 않는다. 서랍은 나의 LENS(/my-lens?tab=archive)에 있다. 옛 홈 서랍 주소(/?tab=archive)는 FeedPage가 그리로 보낸다.
    { key: 'timeline', label: '타임라인', href: '/timeline', active: active === 'timeline', tier: 'more' },
    { key: 'games', label: '게임', href: '/games', active: active === 'games', tier: 'more' },
  ];
}
