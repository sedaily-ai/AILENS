'use client';

import { useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { MbtiGroupId } from "@/shared/data/mbtiGroups";
import type { CmsLens } from "@/shared/lib/api/cmsPostsApi";
import type { ArchiveItem } from "@/shared/lib/content/archiveItems";

// Feature Tab Components
import { NewsFeedTab, pickSection, type DayCards, type EditorPicks } from "@/features/news-feed";
import { HomePreview, useHomePreview } from "./HomePreview";
import { NewsTasteBanner } from "./NewsTasteBanner";
import { SeoulBanner } from "./SeoulBanner";
import { useDayCards } from "./useDayCards";
import type { LatestItem } from "@/features/news-feed";
import type { RestDay } from "@/shared/lib/content/homeEdition";

// 질문창·뉴스 습관 투표·오늘의 1면 카드 묶음. 2026-12-29 홈에서 뺐고(사용자 결정) 로컬 시안(HomePreview)에서만 쓴다. 설문만은 2026-12-31 홈 배너의 팝업(NewsTasteBanner)으로 돌아왔다.
const HomeIntro = dynamic(() => import("./HomeIntro").then((m) => m.HomeIntro));

interface Props {
  living?: unknown;
  selectedGroup: MbtiGroupId;
  onChangeGroup?: () => void;
  onSwitchToStory?: () => void;
  onMbtiChange?: (group: MbtiGroupId) => void;
  // 빌드타임(app/page.tsx) 서버 프리페치 값. NewsFeedTab까지 그대로 하향 전달한다.
  initialLensPosts?: CmsLens[];
  initialArchiveItems?: ArchiveItem[];
  /** 지면 안 '20년 전 오늘' 카드 두 장. */
  dayCards?: DayCards;
  restDay?: RestDay | null;
  /** 서버가 화면을 만든 날(KST). */
  /** 기사 카드 오른쪽 '최신 글' 목록. */
  latest?: LatestItem[];
  /** 에디터 톡 카드의 문장. */
  editorPicks?: EditorPicks;
}

export function FeedPage({
  selectedGroup,
  onMbtiChange,
  living,
  initialLensPosts,
  initialArchiveItems,
  dayCards: servedCards,
  restDay,
  latest,
  editorPicks,
}: Props) {
  const dayCards = useDayCards(servedCards);

  const { edition, controls } = useHomePreview();
  const preview = edition !== 'original' && initialLensPosts?.length
    ? <HomePreview edition={edition} posts={initialLensPosts}><HomeIntro top={null} /></HomePreview>
    : null;

  // 옛 주소 정리(2026-10-19 기능 다이어트). 옛 홈 서랍·'나의 DNA(준비 중)' 탭은 제거됐다.
  // CloudFront 캐시 키에 쿼리가 없어(cache-policy-rsc-aware.json) 서버 리다이렉트를 쓰면 같은 키('/')의 모든 요청이
  // 리다이렉트로 캐시될 수 있으므로 브라우저에서 처리한다. 목적지는 다시 이 규칙에 걸리지 않아 반복 이동이 없다.
  //  - /?tab=archive → 나의 LENS 내 서랍(비로그인은 로그인 후 서랍으로 복귀)
  //  - /?tab=dna, /?tab=feed → 홈(주소의 tab만 지운다)
  //  - /#birthday-market → '그때 그 시절'(/timemachine). 홈 아래 '그날로 떠나요' 구역은 2026-12-16 홈 지면 개편 때 없어졌고, 생일 타임머신은 2026-12-21 타임머신으로 합쳤다.
  //    공유된 옛 주소와 QR·외부 링크가 남아 있어 해시를 새 주소로 보낸다(해시는 서버로 오지 않으므로 브라우저에서 처리).
  const router = useRouter();
  useEffect(() => {
    if (window.location.hash === '#birthday-market') {
      router.replace('/timemachine');
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab === 'archive') {
      router.replace('/my-lens?tab=archive');
      return;
    }
    if (tab === 'dna' || tab === 'feed') {
      params.delete('tab');
      const qs = params.toString();
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-white flex flex-col isolate">
      {/* 메인 콘텐츠 */}
      <style>{`
        @media screen and (max-width: 639px) { #main-content .tab-fade-in { --feed-gutter: clamp(16px, 5.13vw, 22px); } }
        @keyframes tabFadeIn {
          0% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .tab-fade-in { animation: tabFadeIn 0.25s ease-out both; }
      `}</style>
      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* 페이지의 대표 제목. 화면에는 보이지 않고(사용자 결정) 검색 사이트와 화면을 읽어 주는 프로그램만 읽는다. */}
        <h1 className="sr-only">하나의 기사를 네 가지 방식으로</h1>
        <div className="tab-fade-in">
        {/* 피드 - NewsFeedTab 컴포넌트 */}
        {(
          <NewsFeedTab
            living={living}
            topBanner={preview}
            editorPicks={editorPicks}
            banners={<><SeoulBanner /><NewsTasteBanner top={pickSection(initialLensPosts ?? [], 0)[0] ?? null} /></>}
            selectedGroup={selectedGroup}
            onMbtiChange={onMbtiChange}
            initialLensPosts={initialLensPosts}
            initialArchiveItems={initialArchiveItems}
            dayCards={dayCards}
            restDay={restDay}
            latest={latest}
          />
        )}

        </div>

        <section className="mx-auto max-w-3xl px-5 py-10 leading-relaxed">
          <h2 className="mb-4 text-xl font-bold">서울경제 AI LENS 이용 안내</h2>
          <details className="border-t py-3">
            <summary className="cursor-pointer font-semibold">기사와 AI가 만든 콘텐츠는 어떻게 다른가요?</summary>
            <p className="mt-2">서울경제신문 기자가 취재한 기사를 AI가 레터·웹툰·팟캐스트·영상으로 재구성합니다. 편집팀은 발행 후 내용을 점검합니다. <Link className="underline" href="/about">제작 과정</Link>을 읽어보거나 <Link className="underline" href="/contact">오류를 알려주세요</Link>.</p>
          </details>
          <details className="border-t py-3">
            <summary className="cursor-pointer font-semibold">금리와 환율은 언제 기준인가요?</summary>
            <p className="mt-2">지표마다 발표 시점이 다릅니다. <Link className="underline" href="/mylens">MY LENS</Link>에서 관심 지표를 열고 기준일과 출처를 확인하세요.</p>
          </details>
          <details className="border-y py-3">
            <summary className="cursor-pointer font-semibold">과거 신문 1면은 어디서 보나요?</summary>
            <p className="mt-2"><Link className="underline" href="/timemachine">타임머신</Link>에서 날짜를 고르면 그날의 서울경제신문 1면을 볼 수 있습니다. 주요 사건은 <Link className="underline" href="/timemachine/cards">카드뉴스</Link>로도 읽을 수 있습니다.</p>
          </details>
        </section>
      </main>
      {controls}

    </div>
  );
}
