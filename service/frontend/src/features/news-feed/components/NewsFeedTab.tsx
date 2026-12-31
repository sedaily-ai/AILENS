'use client';

import type { MbtiGroupId } from "@/shared/data/mbtiGroups";
import type { CmsLens } from "@/shared/lib/api/cmsPostsApi";
import type { ArchiveItem } from "@/shared/lib/content/archiveItems";
import { LensPreviewSection } from "./sections/LensPreviewSection";
import { LatestGridSection } from "./sections/LatestGridSection";
import type { ReactNode } from "react";
import type { DayCards } from "../lib/dayCard";
import type { EditorPicks } from "../lib/editorPicks";
import type { RestDay } from "@/shared/lib/content/homeEdition";
import type { LatestItem } from "./sections/HomeLatest";
import { HomeLatest } from "./sections/HomeLatest";
import { yearsAgo } from "../lib/yearsAgo";
import { BirthdayPaper } from "./sections/BirthdayPaper";
import { HomeStories } from "./sections/HomeStories";
import { HomeTop } from "./sections/HomeTop";
import { LivingSlot } from "./sections/LivingSlot";
import { RecoverHomeFeed } from "./RecoverHomeFeed";

interface Props {
  living?: unknown;
  selectedGroup: MbtiGroupId;
  onMbtiChange?: (group: MbtiGroupId) => void;
  // 빌드타임(app/page.tsx) 서버 프리페치 값을 각 섹션에 하향 전달한다. 없으면 각 섹션이 클라이언트에서 로드한다.
  initialLensPosts?: CmsLens[];
  // "최신 뉴스" 그리드와 카테고리 레일이 공유하는 letters 원본. 한 번만 fetch해 최신순 슬라이스와 카테고리별 필터에 함께 사용한다(app/page.tsx 참조).
  initialArchiveItems?: ArchiveItem[];
  /** 지면 안 '20년 전 오늘' 카드 두 장. 카드 목록은 widgets에 있어 FeedPage가 넘긴다. */
  dayCards?: DayCards;
  /** 신문이 없는 날이면 그날 정보. 지면이 있는 날은 null. */
  restDay?: RestDay | null;
  /** 기사 카드 오른쪽 '최신 글' 목록. */
  latest?: LatestItem[];
  // 우측 사이드바(HomeSideBar) — features 레이어는 widgets를 직접 import할 수 없으므로(FSD 단방향 규칙) 렌더된 엘리먼트를 받는다.
  // 조립은 호출부(widgets/FeedPage/FeedPage.tsx)가 담당한다.
  sidebar?: ReactNode;
  // 홈 지면 위 소개 영역. features 간 import 금지라 onboarding의 장면 카드를 FeedPage가 조립해 넘긴다.
  homeIntro?: ReactNode;
  // 본문 칼럼(gridColumn:1) 맨 위, 히어로 캐러셀 위에 얹는 배너 슬롯. sidebar와 같은 이유로 렌더된 엘리먼트를 받는다.
  topBanner?: ReactNode;
  /** 에디터 톡 카드의 문장. */
  editorPicks?: EditorPicks;
  /** 소개 영상 옆 배너들(서울 이야기, 뉴스 습관 설문). 설문과 펭귄은 onboarding에 있어 FeedPage가 넘긴다. */
  banners?: ReactNode;
}

export function NewsFeedTab({
  living,
  initialLensPosts,
  initialArchiveItems,
  dayCards,
  restDay,
  latest,
  sidebar,
  homeIntro,
  topBanner,
  editorPicks,
  banners,
}: Props) {

  const archiveItems = initialArchiveItems ?? [];
  const line = <hr className="mt-[26px] mb-[14px] border-0 border-t border-[#d2cfc5]" />;
  const tail = () => <>{line}<HomeTop banners={banners} /></>;
  const side = latest?.length ? <HomeLatest items={latest} /> : null;
  const below = (date: string) => <><LivingSlot feed={living} />{dayCards && <HomeStories key={dayCards.day} date={date} columns={dayCards.columns} />}<BirthdayPaper key={`paper-${dayCards?.day ?? date}`} date={date} day={dayCards?.day ?? yearsAgo(date, 20)} /></>;

  // 흰 배경은 FeedPage가 칠한다. 여기는 투명으로 둔다.
  return (
    <div className="min-h-screen">
      {/* Noto Serif KR 로딩은 layout.tsx <head>의 <link> 하나로 통합했으므로 여기서 @import하지 않는다. */}
      <style>{`
        .editorial-title {
          font-family: 'Noto Serif KR', serif;
        }
      `}</style>

      {/*
         우측 사이드바 — 인기글(HotLettersRail)과 안내 카드(HomeSideBar)를 sticky 컨테이너로 묶는다.
         features 레이어는 widgets를 직접 import할 수 없어 `sidebar` prop으로 받으며, 조립은 widgets/FeedPage/FeedPage.tsx가 한다.
         CSS Grid 2열(본문 1fr + 사이드바 280px)이며 lg 미만에서는 사이드바가 표시되지 않는다(HomeSideBar의 className="hidden lg:block").
         모든 섹션은 본문 칼럼(gridColumn:1)에 두고, 사이드바는 gridColumn:2 하나로 본문 전체 높이만큼 늘어난다.
         홈은 2026-12-16 '최신 글' 사이드바를 뺐다(FeedPage가 sidebar를 넘기지 않음). sidebar가 없으면 1열로 본문이 전체 폭을 쓴다.
       */}
      <div className="mx-auto" style={{ maxWidth: 1320, padding: 'clamp(12px, 1.4vw, 20px) var(--feed-gutter, clamp(24px, 3.5vw, 44px)) 0' }}>
        <div className={sidebar ? "grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]" : "grid grid-cols-1"} style={{ columnGap: 64 }}>
          <div style={{ gridColumn: 1 }}>
            {topBanner}

            {/*
               홈은 2026-12-16부터 오늘의 지면만 둔다. 2026-12-30부터 소개 영상·생일 신문·생활경제도 지면 안(tail·below)에 싣는다 — 그 아래 최신 뉴스 그리드·카테고리·타임머신·웹툰·영상·오디오·게임 섹션은 모두 뺐다(사용자 요청 "최신 뉴스 아래부터 다 삭제").
               지면 데이터가 없는 날만 예전 최신 뉴스 그리드로 대신한다(홈이 비지 않게).
             */}
            {initialLensPosts?.length ? (
              <div style={{ paddingBottom: 'clamp(36px, 4.4vw, 52px)' }}>
                <LensPreviewSection editorPicks={editorPicks} initialItems={initialLensPosts} restDay={restDay} intro={homeIntro} tail={tail} side={side} below={below} />
              </div>
            ) : archiveItems.length ? (
              <>{homeIntro}<LivingSlot feed={living} /><LatestGridSection items={archiveItems} /></>
            ) : (
              <RecoverHomeFeed fallback={<LivingSlot feed={living} />} intro={homeIntro} tail={tail} side={side} below={below} />
            )}
          </div>

          {sidebar}
        </div>
      </div>

      {/* 뉴스레터 구독 섹션은 두지 않는다. onboarding 페이지의 NewsletterCTA 컴포넌트는 그대로 사용한다. */}

      {/* 하단 여백은 두지 않는다 — 지면 아래는 곧바로 푸터(같은 종이색)가 이어진다. 간격은 위 래퍼의 paddingBottom 하나로만 조절한다. */}
    </div>
  );
}
