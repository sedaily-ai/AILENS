"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useChannelList } from "@/components/ContentTable/useChannelList";
import { ErrorNote } from "@/components/Feedback";
import { ContentTable, SimpleBulkBar } from "@/components/ContentTable";
import { usePromptLab } from "@/components/PromptChatLab";

// 2026-08-09 — 영상이 레터 작성 화면(풀스크린 캔버스, /posts/edit) 안 탭에서
// 빠져나와 별도 메뉴가 됐다. 웹툰/page.tsx와 같은 이유·같은 구조 — 독립된
// 메뉴·독립된 "새 글 쓰기"를 유지하되, 표 자체는 글 관리와 같은
// ContentTable을 쓴다("표는 공통된 컴포넌트 사용" 요청). 채널이 이미 video
// 하나로 고정된 화면이라 ContentTable의 채널 열은 뺐다.

// VideoMode.tsx와 로직 동일(admin 내부에서도 페이지가 갈려 공유 안 함, 이
// 저장소가 이미 감수하는 패턴 — VideoMode.tsx 주석 참조).
function extractYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

// useSearchParams 는 클라이언트 사이드 only — static export 시 Suspense boundary 필수.
export default function VideoPageWrapper() {
  return (
    <Suspense fallback={<div className="ui-spinner w-5 h-5 mt-4" />}>
      <VideoPage />
    </Suspense>
  );
}

function VideoPage() {
  const { table, bulk, visibleCount, error } = useChannelList("video");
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
          영상{" "}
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
            프롬프트
          </button>
          <Link href="/video/edit" className="ui-btn ui-btn-primary rounded-lg px-4 py-2 text-sm font-semibold">
            새 영상
          </Link>
        </div>
      </div>

      {error && <ErrorNote message={error} />}

      <ContentTable
        {...table}
        editHref={(p) => `/video/edit?id=${encodeURIComponent(p.id)}`}
        newHref="/video/edit"
        newLabel="새 영상"
        emptyTitle="아직 영상이 없습니다"
        emptyHint="유튜브 링크 하나만 있으면 됩니다."
        thumbnail={(p) => {
          const videoId = extractYouTubeId(p.body_inline.video_url ?? "");
          return p.cover_image_url || (videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null);
        }}
      />

      {bulk.count > 0 && (
        <div className="fixed inset-x-0 bottom-10 z-30 flex justify-center px-4 lg:pl-[240px]">
          <SimpleBulkBar {...bulk} />
        </div>
      )}
    </div>
  );
}
