"use client";

import { MyLensPicker } from "./MyLensPicker";
import { useEffect, useRef, useState } from "react";
import { DatePickerField } from "@/components/DatePickerField";
import { CoverImageField } from "@/components/CoverImageField";
import { CustomSelect } from "@/components/CustomSelect";
import { PostFormShell } from "./PostFormShell";
import { MetaField, MetaDivider } from "./MetaField";
import { LABEL, type ModeProps } from "./shared";
import { LineList } from "./LineList";
import { WebtoonPanelsEditor } from "./WebtoonPanelsEditor";
import { MediaDownloadButton } from "@/components/MediaDownloadButton";
import { AdminApiError, adminApi } from "@/lib/adminClient";
import { useToast } from "@/components/Toast";
import { ECON_CATEGORIES, type CmsLensItem } from "@/lib/types";

// YouTube 링크 → 영상 ID(VideoMode.tsx와 동일 로직, admin/frontend 안에서도
// 중복 — 서비스 프런트와의 중복(shared/lib/videoEmbed.ts)과 같은 이유로
// 감수한다). 영상·팟캐스트 두 탭 모두 이 미리보기를 쓴다.
function extractYouTubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  );
  return m ? m[1] : null;
}

// 2026-09-28, 사용자 지적 — "팟캐스트, 영상 부분... 실제 걸로 나오게 하면
// 안되는건가요? 지금 링크로만 있는 상황이라서": 자동 파이프라인이 채우는
// media_url/video_url은 YouTube가 아니라 S3에 직접 올라간 mp3/mp4
// 파일이라(예: .../media/podcast/mustknow-auto/xxx-podcast.mp3),
// YouTube 썸네일만 그리던 예전 로직으로는 아무 미리보기도 안 뜨고
// 링크 입력창만 보였다 — YouTube면 iframe으로, 아니면 그냥 <audio>/
// <video> 태그로 URL을 직접 재생한다(파일 확장자를 굳이 안 가린다 —
// 브라우저가 재생 못 하면 컨트롤만 뜨고 조용히 실패하는 정도라 안전).
function MediaPreview({ url, kind }: { url: string; kind: "audio" | "video" }) {
  if (!url.trim()) return null;
  const videoId = extractYouTubeId(url);
  if (videoId) {
    return (
      <div className="mt-3 aspect-video w-full max-w-[360px] overflow-hidden rounded-lg bg-black">
        <iframe
          src={`https://www.youtube.com/embed/${videoId}`}
          title="미리보기"
          className="h-full w-full"
          allow="accelerate-compute; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  if (kind === "audio") {
    return (
      <audio controls src={url} className="mt-3 w-full max-w-[360px]">
        오디오를 재생할 수 없습니다.
      </audio>
    );
  }
  return (
    <video controls src={url} className="mt-3 w-full max-w-[360px] rounded-lg bg-black">
      영상을 재생할 수 없습니다.
    </video>
  );
}

// mode="lens" — "오늘의 이슈, 4가지 시선"(2026-08-12) → "4개 포맷 편집"으로
// 재구성(2026-08-19). 원래는 "원인이 궁금한 사람/사람이 먼저 보이는 사람/
// 내 일이 걱정되는 사람/숫자부터 찾는 사람" 4개 고정 독자-관점 라벨로,
// 관리자가 매번 새로 짓지 않고 질문+불릿만 채우면 됐다.
//
// service/frontend의 공개 페이지(LensViewClient.tsx)는 애초에 이 4개 슬롯을
// 인덱스 기준으로 "레터/웹툰(카드뉴스로 시작했던 것)/팟캐스트/영상" 4개
// 출력 포맷으로 다시 해석해 보여주고 있었다(shared/constants/
// lensPerspectives.ts의 LENS_FORMATS, 2026-08-18 "국장님 지시"). 그런데
// admin의 라벨·질문 문구는 여전히 "누구의 시선인가"를 묻고 있어서 관리자
// 입장에서 자신이 채우는 게 실제로 어떤 포맷으로 나가는지 알 수 없었다.
// 이번 개편으로 admin 라벨 자체를 실제 출력 포맷(레터/웹툰/팟캐스트/영상)
// 이름으로 맞추고, 각 포맷의 프롬프트(admin/frontend/src/app/(authenticated)/
// posts,webtoon,video,podcast의 "프롬프트" 버튼과 같은 DB, PROMPT#<channel>/
// published)를 그대로 가져와 "AI로 생성" 버튼으로 즉석에서 결과를 보여준다
// (POST /admin/prompts/{category}/{name}/test, PromptDrawer와 동일 백엔드).
// 인덱스 순서·타이틀·독자 관점 UI(LENS_PERSPECTIVES) 자체는 이미 승인된
// 디자인이라 손대지 않았다 — 여긴 그 슬롯에 무엇을 채우는지 안내하는 admin
// 쪽 라벨만 바꾼다.
export const LENS_LABELS = ["레터", "웹툰", "팟캐스트", "영상"] as const;

// 프롬프트 DB의 category(=channel) — LENS_LABELS와 같은 인덱스 순서.
// admin/backend/routes/prompts.py는 category에 별도 허용 목록이 없어
// letters/webtoon/podcast/video 그대로 쓸 수 있다.
const FORMAT_CHANNELS = ["letters", "webtoon", "podcast", "video"] as const;

const FORMAT_HINTS = [
  "구조와 인과 중심의 전체 글. 문단으로 쓴다.",
  "컷(이미지+캡션)을 순서대로 올린다 — 웹툰 화면과 같은 방식.",
  "1인 화자 대본. 오디오·영상 링크가 있으면 홈 플레이어와 같은 방식으로 붙인다.",
  "컷별 각본을 불릿으로 정리하고, 실제 영상 링크가 있으면 붙인다.",
] as const;

export const EMPTY_LENSES: CmsLensItem[] = LENS_LABELS.map((label) => ({
  label,
  question: "",
  bullets: [],
  paragraphs: [],
}));

export function LensMode({ value, body, patch, patchBody }: ModeProps) {
  const toast = useToast();
  const lenses = body.lenses && body.lenses.length === 4 ? body.lenses : EMPTY_LENSES;
  const [tab, setTab] = useState(0);
  const [article, setArticle] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<string | null>(null);

  // 2026-09-11 — "AI로 생성"이 GPT-4o에서 각 채널의 실제 프로덕션 모델
  // (Bedrock — 레터는 Opus 5)로 바뀌면서 작업+폴링 방식이 됐다(레터는
  // 실측상 API Gateway 30초 벽 안에 동기 응답이 불가능했다 —
  // PromptDrawer.tsx의 같은 이유 참조). 재귀 폴링이라 useCallback 대신
  // 함수 선언(호이스팅 필요).
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    },
    []
  );

  function pollJob(channel: string, jobId: string) {
    adminApi
      .getPromptTestJob(channel, "published", jobId)
      .then((j) => {
        if (j.status === "pending") {
          pollTimerRef.current = setTimeout(() => pollJob(channel, jobId), 4000);
          return;
        }
        setGenerating(false);
        if (j.status === "done") setGenerated(j.output);
        else
          toast.show(`생성 실패: ${j.error ?? "알 수 없는 오류"}`, "error");
      })
      .catch((err) => {
        setGenerating(false);
        toast.show(
          `상태 조회 실패: ${err instanceof AdminApiError ? err.message : "알 수 없는 오류"}`,
          "error"
        );
      });
  }

  const patchLens = (i: number, p: Partial<CmsLensItem>) => {
    const next = lenses.map((l, idx) => (idx === i ? { ...l, ...p } : l));
    patchBody({ lenses: next });
  };

  const generate = async () => {
    if (!article.trim()) {
      toast.show("기사 원문을 붙여넣어 주세요", "error");
      return;
    }
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setGenerating(true);
    setGenerated(null);
    try {
      const channel = FORMAT_CHANNELS[tab];
      const { active_content } = await adminApi.getPrompt(channel, "published");
      if (!active_content.trim()) {
        toast.show(
          `${LENS_LABELS[tab]} 프롬프트가 비어 있습니다 — 먼저 ${channel} 화면에서 프롬프트를 채워주세요`,
          "error"
        );
        setGenerating(false);
        return;
      }
      const { job_id } = await adminApi.testPrompt(channel, "published", active_content, article);
      pollTimerRef.current = setTimeout(() => pollJob(channel, job_id), 4000);
    } catch (err) {
      setGenerating(false);
      toast.show(
        `생성 실패: ${err instanceof AdminApiError ? err.message : "알 수 없는 오류"}`,
        "error"
      );
    }
  };

  const lens = lenses[tab];

  return (
    <PostFormShell
      className="space-y-3"
      coverImage={{
        value: value.cover_image_url ?? null,
        onChange: (url) => patch({ cover_image_url: url }),
        fallbackHint: "표지·포맷 카드 배경으로 함께 쓰입니다.",
      }}
      headline={value.headline ?? ""}
      onHeadlineChange={(v) => patch({ headline: v })}
      headlinePlaceholder="예: 카카오뱅크 주담대 접수가 마감되기까지 걸린 시간"
      subtitle={value.subtitle ?? ""}
      onSubtitleChange={(v) => patch({ subtitle: v })}
      subtitlePlaceholder="핵심요약 — 무슨 일이 있었는지 2~3문장으로"
      subtitleRows={4}
      metaRow={
        <>
          <MetaField label="발행일">
            <DatePickerField
              value={value.publish_date ?? ""}
              onChange={(v) => patch({ publish_date: v })}
            />
          </MetaField>
          <MetaDivider />
          {/* 원문 URL — 서울경제 원본 취재 기사 링크(2026-08-13, SEO/GEO/AEO
              감사). 없어도 발행은 된다 — 있으면 상세 페이지에 "원문 보기"
              링크와 JSON-LD citation으로 노출된다. */}
          <MetaField label="원문 URL">
            <input
              value={value.source_url ?? ""}
              onChange={(e) => patch({ source_url: e.target.value || null })}
              placeholder="https://www.sedaily.com/..."
              className="ui-input rounded-lg px-2 py-0.5 text-[12.5px]"
              style={{ width: 220 }}
            />
          </MetaField>
          <MetaDivider />
          {/* 카테고리 — letters(PostMode.tsx)와 같은 값·같은 저장 위치
              (body.category). 2026-08-20 추가: lens 글도 /markets 등
              카테고리 페이지에 같이 노출하려면 필요. 안 채우면(미분류)
              어느 카테고리 페이지에도 안 뜨고 /lens 안에서만 보인다 —
              에러는 아니다. */}
          <MetaField label="카테고리">
            <CustomSelect
              value={body.category ?? ""}
              onChange={(v) => patchBody({ category: v || undefined })}
              options={[
                { value: "", label: "미분류" },
                ...ECON_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
          </MetaField>
        </>
      }
    >
      <div className="space-y-5 px-6 py-5">
        {/* 순수 기사 사진 — 이전과 동일. */}
        <div>
          <p className={LABEL}>
            기사 사진 (텍스트 없는 원본)
            <span className="ml-2 font-normal text-gray-500">
              웹 카드의 사진 칸에 쓰입니다. 글자·로고가 없는 사진을 넣어주세요. 비우면 사진 없이 텍스트만 나갑니다.
            </span>
          </p>
          <CoverImageField
            value={body.photo_image_url ?? null}
            onChange={(url) => patchBody({ photo_image_url: url })}
            fallbackHint="비워두면 웹에서 사진 칸 없이 텍스트만 노출됩니다."
          />
        </div>

        {/* 기사 원문 — 4개 포맷 전부가 공유하는 AI 생성용 원본. 저장 대상이
            아니다(DB에 안 들어감) — 탭을 옮겨도 유지되도록 컴포넌트 로컬
            상태로만 둔다. */}
        <div>
          <label className={LABEL}>
            기사 원문 (AI 생성용)
            <span className="ml-2 font-normal text-gray-500">
              여기 붙여넣고 각 포맷 탭에서 &ldquo;AI로 생성&rdquo;을 누르면 그 포맷의
              프롬프트로 초안을 만들어줍니다. 저장되지 않는 임시 입력입니다.
            </span>
          </label>
          <textarea
            value={article}
            onChange={(e) => setArticle(e.target.value)}
            rows={6}
            placeholder="기사 원문을 붙여넣으세요"
            className="ui-input w-full rounded-lg px-3 py-2.5 text-sm leading-relaxed"
          />
        </div>

        <div>
          <p className={LABEL}>
            4개 포맷{" "}
            <span className="ml-2 font-normal text-gray-500">
              이왕이면 순서대로(레터 → 웹툰 → 팟캐스트 → 영상) 편집해 보세요.
            </span>
          </p>

          {/* 탭 — "이왕이면 4개의 탭을 주고 순서대로 편집"(2026-08-19 요청). */}
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
            {LENS_LABELS.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setTab(i);
                  setGenerated(null);
                }}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
                  tab === i ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 rounded-xl border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-gray-500">{FORMAT_HINTS[tab]}</p>
              <button
                type="button"
                onClick={() => void generate()}
                disabled={generating}
                className="ui-btn ui-btn-primary shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                {generating ? "생성 중..." : "AI로 생성"}
              </button>
            </div>
            {generating && (
              <p className="text-[11px] text-gray-400">
                이 포맷의 실제 프로덕션 모델을 그대로 쓰다 보니(레터는 Opus 5) 수십 초 걸릴 수 있습니다.
              </p>
            )}

            {generated && (
              <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-[13px] leading-relaxed text-gray-700">
                {generated}
              </div>
            )}

            <div>
              <label className={LABEL}>제목·질문</label>
              <input
                value={lens.question}
                onChange={(e) => patchLens(tab, { question: e.target.value })}
                placeholder={tab === 0 ? "레터 제목" : `${LENS_LABELS[tab]} 카드의 짧은 제목`}
                className="ui-input w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>

            {/* 포맷별 실제 미디어 입력 — "웹툰 탭 누르면 웹툰을 넣을 수
                있어야 한다"(2026-08-19 요청). 각자 다른 채널의 편집 화면과
                같은 컴포넌트·패턴을 그대로 재사용하되, 저장 위치만 이
                lens 슬롯(CmsLensItem)이다 — channels:["webtoon"/"video"]
                글의 body_inline과는 완전히 별개 공간. */}
            {tab === 0 && (
              <LineList
                label="본문 (문단)"
                hint="빈 줄로 문단을 나눕니다"
                items={lens.paragraphs ?? []}
                onChange={(v) => patchLens(tab, { paragraphs: v })}
                rows={10}
                placeholder={"첫 문단\n\n두 번째 문단"}
              />
            )}

            {tab === 0 && (
              <MyLensPicker
                text={[value.headline, value.subtitle, ...(lens.paragraphs ?? [])].join(" ")}
                source={value.source_url}
                selected={body.my_lens_card}
                onChange={(my_lens_card) => patchBody({ my_lens_card })}
              />
            )}

            {tab === 1 && (
              <div>
                <label className={LABEL}>
                  컷
                  <span className="ml-2 font-normal text-gray-500">
                    위에서 아래로 순서대로 보여집니다. webtoon/edit과 같은 편집기입니다.
                  </span>
                </label>
                <WebtoonPanelsEditor
                  panels={lens.images ?? []}
                  onChange={(v) => patchLens(tab, { images: v })}
                />
              </div>
            )}

            {tab === 2 && (
              <div>
                <label className={LABEL}>
                  미디어 링크
                  <span className="ml-2 font-normal text-gray-500">
                    홈 플레이어와 같은 방식 — YouTube 등 오디오/영상 링크.
                  </span>
                </label>
                <input
                  type="url"
                  value={lens.media_url ?? ""}
                  onChange={(e) => patchLens(tab, { media_url: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="ui-input w-full rounded-lg px-3 py-2 text-sm"
                />
                <MediaPreview url={lens.media_url ?? ""} kind="audio" />
                <MediaDownloadButton url={lens.media_url ?? ""} className="mt-2" />
              </div>
            )}

            {tab === 3 && (
              <div>
                <label className={LABEL}>영상 URL</label>
                <input
                  type="url"
                  value={lens.video_url ?? ""}
                  onChange={(e) => patchLens(tab, { video_url: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... 또는 youtu.be/..."
                  className="ui-input w-full rounded-lg px-3 py-2 text-sm"
                />
                <MediaPreview url={lens.video_url ?? ""} kind="video" />
                <MediaDownloadButton url={lens.video_url ?? ""} className="mt-2" />
              </div>
            )}

            {tab !== 0 && (
              <LineList
                label={tab === 1 ? "요약 문구 (이미지 없을 때 대체 텍스트)" : tab === 2 ? "챕터" : "타임라인"}
                hint="한 줄에 한 항목, 보통 3~5개"
                items={lens.bullets}
                onChange={(v) => patchLens(tab, { bullets: v })}
                rows={6}
                placeholder={tab === 1 ? "훅 — 캡션" : "1) 사실 하나\n2) 사실 둘"}
              />
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  setTab((t) => Math.max(0, t - 1));
                  setGenerated(null);
                }}
                disabled={tab === 0}
                className="ui-btn ui-btn-ghost rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-40"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab((t) => Math.min(3, t + 1));
                  setGenerated(null);
                }}
                disabled={tab === 3}
                className="ui-btn ui-btn-ghost rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-40"
              >
                다음 →
              </button>
            </div>
          </div>
        </div>
      </div>
    </PostFormShell>
  );
}
