"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useChannelList } from "@/components/ContentTable/useChannelList";
import { ErrorNote } from "@/components/Feedback";
import { ContentTable, SimpleBulkBar } from "@/components/ContentTable";
import { usePromptLab } from "@/components/PromptChatLab";

// 2026-08-09 — 웹툰이 레터 작성 화면(풀스크린 캔버스, /posts/edit) 안 탭에서
// 빠져나와 별도 메뉴가 됐다. 한때 글 관리 목록에 채널 필터로 합쳐봤지만
// "새 글 쓰기 누를 때 종류를 또 골라야 해서 불편하다"는 지적으로 같은 날
// 다시 뺐다 — 독립된 메뉴·독립된 "새 글 쓰기"를 유지하되, 표 자체는
// 글 관리와 같은 ContentTable을 쓴다("표는 공통된 컴포넌트 사용" 요청).
// 채널이 이미 webtoon 하나로 고정된 화면이라 ContentTable의 채널 열은 뺐다.
//
// 2026-09-14 — "프롬프트 편집/스토리보드 테스트/이미지 실험실" 3단계
// StepBar(아래 커밋 로그의 LAB_STEPS/StepBar)를 PromptChatLab 하나로
// 통합했다(사용자 요청: "클로드처럼 채팅을 할 수 있는 형태로"). 스토리보드
// 테스트·컷 생성 로직은 이후 PromptChatLab/WebtoonCutGenerator로 옮겨 붙었고,
// 안 쓰이게 된 WebtoonStoryboardLab.tsx는 2026-09-16 삭제(다른 화면에서
// 쓰는 PromptDrawer는 그대로 유지).

// useSearchParams 는 클라이언트 사이드 only — static export 시 Suspense boundary 필수.
export default function WebtoonPageWrapper() {
  return (
    <Suspense fallback={<div className="ui-spinner w-5 h-5 mt-4" />}>
      <WebtoonPage />
    </Suspense>
  );
}

function WebtoonPage() {
  const { table, bulk, visibleCount, error } = useChannelList("webtoon");
  const searchParams = useSearchParams();
  const { open: openPromptLab } = usePromptLab();
  useEffect(() => {
    if (searchParams.get("panel") === "chat") openPromptLab();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 시 1회만 URL을 읽어 복원(이후 탭 전환 등은 Provider가 직접 관리)
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between flex-wrap gap-2">
        <h1 className="font-display text-[26px] font-bold text-[var(--text-primary)]">
          웹툰{" "}
          {visibleCount !== null && (
            <span className="text-[var(--text-muted)] font-normal text-lg">({visibleCount})</span>
          )}
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openPromptLab()}
            className="ui-btn ui-btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
            </svg>
프롬프트 실험
          </button>
          <Link href="/webtoon/edit" className="ui-btn ui-btn-primary rounded-lg px-4 py-2 text-sm font-semibold">
            새 웹툰
          </Link>
        </div>
      </div>

      {error && <ErrorNote message={error} />}

      <ContentTable
        {...table}
        editHref={(p) => `/webtoon/edit?id=${encodeURIComponent(p.id)}`}
        newHref="/webtoon/edit"
        newLabel="새 웹툰"
        emptyTitle="아직 웹툰이 없습니다"
        emptyHint="컷 이미지를 만들어서 순서대로 업로드하면 됩니다."
        thumbnail={(p) => p.cover_image_url || p.body_inline.images?.[0]?.url || null}
      />

      {bulk.count > 0 && (
        <div className="fixed inset-x-0 bottom-10 z-30 flex justify-center px-4 lg:pl-[240px]">
          <SimpleBulkBar {...bulk} />
        </div>
      )}

    </div>
  );
}
