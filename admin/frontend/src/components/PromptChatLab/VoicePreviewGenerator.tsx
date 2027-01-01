"use client";

import { useEffect, useRef, useState } from "react";
import type { SendResult, WsPushBase } from "@/lib/useAdminChatSocket";
import type { ChatThreadMessage, PromptHistoryEntry } from "@/lib/types";
import { CollapsibleSection } from "./CollapsibleSection";
import { PromptVersionReference, type PromptVersionReferenceHandle } from "./PromptVersionReference";
import { ApplyReviewModal } from "./ApplyReviewModal";
import { StepTabs } from "./StepTabs";
import { PodcastVoiceSelect, type ParsedDoc as PodcastParsedDoc } from "./PodcastVoiceSettingsPanel";
import { type SlotState, newSlot, restoredSlot, summarize, previewRequest, podcastDoc, resetAudio } from "./voiceSlotModel";

export function VoicePreviewGenerator({
  placeholder,
  stickyTop = 0,
  threadId = null,
  restoredCards,
  persistArtifact,
  wsOpen,
  send,
  subscribe,
  onApplyToProduction,
  productionDefaults,
  serverVersion,
  promptHistory,
  testVersion,
  onTestVersionChange,
  onServerVersionChange,
  onPromptHistoryRefresh,
  category,
  name,
}: {
  placeholder?: string;
  /** 2026-09-27 — "테스트 추가" 띠 sticky 고정용, WebtoonCutGenerator.tsx
   *  주석 참고(프로덕션 카드 실측 높이). */
  stickyTop?: number;
  /** 2026-09-24 — 지금 열려있는 대화 스레드 id. 바뀌면(다른 대화를
   *  열거나 "새 대화") 카드 목록을 restoredCards로 다시 구성한다(사용자
   *  지적: "대화 하고 나갔다 오면... 음성... 사라지는데... 나머지들도
   *  다 남으면 좋지"). 안 주면(기본 null) 복원 로직이 그냥 안 켜진다. */
  threadId?: number | null;
  /** 이 대화에 저장된 카드들 — 부모(PromptTextLab)가 openThread에서
   *  모아 내려준다. */
  restoredCards?: NonNullable<ChatThreadMessage["audioPreview"]>[];
  /** 카드가 완료되면(audio_ready) 이 대화에 조용히 저장한다(채팅
   *  말풍선은 안 건드림) — useChatLabThread.ts::persistArtifact. 안 주면
   *  저장을 건너뛴다(기존 호출부 호환). 2번째 인자로 카드의
   *  ownerThreadId를 명시적으로 넘긴다 — 생성 도중 사용자가 다른
   *  대화로 넘어가도 원래 대화에 정확히 저장되게. */
  persistArtifact?: (payload: Record<string, unknown>, targetThreadId?: number | null) => void;
  /** 소켓 연결 자체는 부모(PromptTextLab)가 useAdminChatSocket()으로 한 번만
   *  만들어 내려준다 — WebtoonCutGenerator.tsx와 동일 패턴. */
  wsOpen: boolean;
  send: (kind: string, data?: unknown) => SendResult;
  subscribe: (listener: (msg: WsPushBase) => void) => () => void;
  /** 2026-09-26(후속), 사용자 지적 — "생성 프롬프트에서도 프로덕션 적용,
   *  이미지 생성 컷에서도 프로덕션 적용 이렇게 따로 있는게 아니고...
   *  테스트 카드에서 적용할 수 있게": "테스트 N" 카드의 통합 "프로덕션에
   *  적용" 버튼이 부른다 — 이 슬롯의 Google 성우 설정을 그 자리에서
   *  바로 발행까지 한다(PodcastVoiceSettingsPanel.tsx::applyAndPublish).
   *  format==="video"일 땐 부모가 이 prop 자체를 안 넘긴다 —
   *  VideoCardGenerator.tsx가 그 탭을 전담한다. */
  onApplyToProduction?: (data: PodcastParsedDoc) => Promise<void>;
  /** 2026-09-26(후속), 사용자 지적(WebtoonCutGenerator.tsx와 동일) — "테스트
   *  카드도 마찬가지": 지금 실제 발행된 음성 설정 — 카드의 프롬프트
   *  버전과 음성 설정이 둘 다 이미 이 값과 같으면 "프로덕션에 적용"이
   *  no-op이라 비활성화한다. 아직 안 불러왔으면(null) 판단을 보류한다. */
  productionDefaults: PodcastParsedDoc | null;
  /** 2026-09-26, 최종 형태 — 카드마다 독립된 프롬프트 편집 초안을 갖는다
   *  (PromptVersionReference.tsx 모듈 docstring 참고 — "설명/지침/파일
   *  구조 똑같이 표출하고 수정 가능하도록... 버전 저장할 수 있도록").
   *  카드는 이 값들로 초기 초안(현재 프로덕션 내용)을 채우고, 저장/적용
   *  결과를 부모 state에 반영한다. */
  serverVersion: number | null;
  promptHistory: PromptHistoryEntry[];
  /** 왼쪽 채팅이 지금 쓰는 테스트 버전 — 어느 카드가 "채팅에서 사용 중"인지
   *  표시하는 데 쓴다(2026-09-26 후속, 여러 카드 중 어느 게 활성인지 안
   *  보이는 문제 — PromptVersionReference.tsx 모듈 docstring 참고). */
  testVersion: number | null;
  onTestVersionChange: (version: number | null) => void;
  onServerVersionChange: (version: number) => void;
  onPromptHistoryRefresh: () => void;
  category: string;
  name: string;
}) {
  const [slots, setSlots] = useState<SlotState[]>(() => [newSlot()]);
  const [activeInfos, setActiveInfos] = useState<Record<string, { version: number; label: string | null } | null>>({});
  // 2026-09-26(후속), 사용자 지적 — "생성 프롬프트에서도 프로덕션 적용,
  // 이미지 생성 컷에서도 프로덕션 적용 이렇게 따로 있는게 아니고... 테스트
  // 카드에서 적용할 수 있게": 카드마다 PromptVersionReference의 활성화
  // 능력(activateIfNeeded)을 ref로 붙잡아뒀다가, 카드 레벨의 "프로덕션에
  // 적용" 버튼이 프롬프트 버전+음성 설정을 한 번에 적용한다
  // (WebtoonCutGenerator.tsx와 동일 패턴).
  const promptRefs = useRef<Record<string, PromptVersionReferenceHandle | null>>({});
  // 2026-09-26 — window.confirm 대신 검토 모달(ApplyReviewModal.tsx 참고).
  const [reviewSlotId, setReviewSlotId] = useState<string | null>(null);
  // WS subscribe(아래, 마운트 시 1회 등록)는 클로저가 마운트 시점
  // threadId를 그대로 들고 있어 나중에 바뀐 값을 못 본다 — ref로
  // 최신값을 같이 들고 있는다(2026-09-24 후속, 아래 ownerThreadId 참고).
  const threadIdRef = useRef(threadId);
  useEffect(() => {
    threadIdRef.current = threadId;
  });

  // 2026-09-24 — 대화가 바뀌면 그 대화의 저장된 카드로 목록을 다시
  // 구성한다(없으면 빈 카드 1개로 초기화 — 마운트 시 기본값과 동일).
  // useEffect+setState 대신 렌더 중 비교(WebtoonCutGenerator.tsx의
  // threadId 리셋과 같은 패턴, admin/frontend/CLAUDE.md의 "set-state-in-effect
  // 예외" 대신 근본 수정 원칙) — prop이 바뀌면 그 자리에서 바로 맞춘다.
  //
  // 2026-09-24, 같은 날 후속 — 사용자 지적: "음성 생성중에... 새
  // 대화창을 열고... 다시 돌아오면... 작업이 중단되어있는데... 작업
  // 큐가 돌고 있어야 하는 것 아닌가요?" 처음엔 이 블록이 목록을
  // 통째로 교체해서, 생성 중(status==="pending")이던 카드까지 화면에서
  // 사라졌다 — 서버는 계속 합성 중인데 결과(audio_ready)가 도착해도
  // 받아줄 슬롯이 없어 조용히 버려졌다. 지금 생성 중인 카드는 어느
  // 대화 걸로 바뀌든 그대로 유지하고, 그 자리에 새 대화의 저장된
  // 카드를 이어붙인다 — 결과가 도착하면 아래 WS 핸들러가 ownerThreadId를
  // 보고 알아서 정리한다.
  const [prevThreadId, setPrevThreadId] = useState(threadId);
  if (threadId !== prevThreadId) {
    setPrevThreadId(threadId);
    setSlots((prev) => {
      const stillPending = prev.filter((s) => s.status === "pending");
      const restored = restoredCards && restoredCards.length > 0 ? restoredCards.map(restoredSlot) : [];
      if (stillPending.length > 0) return [...stillPending, ...restored];
      return restored.length > 0
        ? restored
        : [newSlot()];
    });
  }

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === "audio_ready") {
        const m = msg as unknown as { slot_id: string; audio_url: string };
        setSlots((prev) => {
          const target = prev.find((s) => s.id === m.slot_id);
          if (!target) return prev; // 이미 다른 이유로 목록에서 빠진 카드 — 무시
          const next: SlotState = { ...target, status: "done", audioUrl: m.audio_url, error: null };
          persistArtifact?.(
            {
              audioPreview: {
                provider: "google",
                voiceId: next.voiceId,
                audioUrl: m.audio_url,
                summary: next.summary ?? "",
                text: next.text,
              },
            },
            next.ownerThreadId
          );
          // 2026-09-24 — 생성 도중 사용자가 다른 대화로 넘어갔으면(지금
          // 보고 있는 대화 ≠ 이 카드가 속했던 대화) 위에서 이미 그
          // 대화에 정확히 저장했으니, 여기 화면(지금 보고 있는 다른
          // 대화)엔 이 카드를 남겨두지 않는다 — 다시 그 대화를 열면
          // restoredCards로 복원된다.
          return next.ownerThreadId === threadIdRef.current
            ? prev.map((s) => (s.id === m.slot_id ? next : s))
            : prev.filter((s) => s.id !== m.slot_id);
        });
      } else if (msg.type === "audio_error") {
        const m = msg as unknown as { slot_id: string; message: string };
        setSlots((prev) => {
          const target = prev.find((s) => s.id === m.slot_id);
          if (!target) return prev;
          // 실패는 저장하지 않는다(기존 정책 그대로) — 다른 대화로
          // 넘어간 뒤 실패했으면 조용히 치운다, 지금 보는 대화 것이면
          // 에러를 그대로 보여준다.
          return target.ownerThreadId === threadIdRef.current
            ? prev.map((s) => (s.id === m.slot_id ? { ...s, status: "error", error: m.message } : s))
            : prev.filter((s) => s.id !== m.slot_id);
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setSlots는 함수형 갱신, threadIdRef는 ref라 클로저가 오래돼도 안전, subscribe 자체는 마운트 시 한 번만
  }, []);

  const updateSlot = (id: string, patch: Partial<SlotState>) => {
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleGenerate = (id: string) => {
    const s = slots.find((x) => x.id === id);
    if (!s || !s.text.trim() || !wsOpen || s.status === "pending") return;
    // send()가 소켓 상태 확인과 32KB 프레임 크기 가드를 둘 다 내부에서
    // 처리한다(useAdminChatSocket 참고) — 반환값을 확인 안 하면 슬롯이
    // "생성 중"에 영원히 멈춘다.
    const result = send("synthesize_audio", previewRequest(s));
    if (!result.sent) {
      const error = result.tooLarge
        ? `요청이 너무 커서(${result.byteLength?.toLocaleString()}바이트) 보낼 수 없습니다 — 내용을 줄여서 다시 시도해 주세요.`
        : "연결이 끊어졌어요 — 자동으로 다시 연결 중입니다. 잠시 후 다시 시도해 주세요.";
      updateSlot(id, { status: "error", error });
      return;
    }
    updateSlot(id, { status: "pending", error: null, summary: summarize(s), ownerThreadId: threadId });
  };

  const addSlot = () => setSlots((prev) => [...prev, newSlot(prev[prev.length - 1]?.voiceId)]);
  const removeSlot = (id: string) =>
    setSlots((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== id) : prev));

  // 2026-09-26(후속) — WebtoonCutGenerator.tsx::handleApplyTestToProduction과
  // 동일 패턴: 프롬프트 버전 활성화 + 음성 설정 발행을 한 클릭으로 묶는다
  // (확인은 이제 ApplyReviewModal이 맡는다).
  const handleApplyTestToProduction = async (s: SlotState) => {
    if (!onApplyToProduction) return;
    await promptRefs.current[s.id]?.activateIfNeeded();
    await onApplyToProduction(podcastDoc(s.voiceId));
  };
  const reviewingSlot = slots.find((s) => s.id === reviewSlotId) ?? null;

  return (
    <>
      {/* 2026-09-26 — "테스트" 묶음 토글 자체를 없앴다(사용자 지적:
          "프로덕션 토글, 테스트 토글로 분류할 필요가 있을까요? ...
          카드들만 쭉 나오는거겠지?") — 카드 하나하나가 이미 자기
          제목("테스트 N")과 토글을 가지고 있어서, 그걸 또 감싸는
          바깥 묶음은 군더더기였다. "+ 추가"만 카드 목록 위에 남는다. */}
      {/* 2026-09-27(후속) — 사용자 지적: "펼치면 구분이 어려울 수 있어서..
          배경 색을 주면 구분이 좀 더 괜찮을지도", WebtoonCutGenerator.tsx와
          동일하게 선 대신 옅은 회색 배경 띠 + "테스트" 라벨로. */}
      <div
        className="sticky z-10 flex items-center justify-between border-b px-2.5 py-1.5"
        style={{ top: stickyTop, background: "var(--surface-sunken)", borderColor: "var(--border-hairline)" }}
      >
        <span className="text-[10.5px] font-semibold text-[var(--text-faint)]">테스트</span>
        <button
          type="button"
          onClick={addSlot}
          className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
        >
          + 테스트 추가
        </button>
      </div>
      {/* 2026-09-27(후속) — 카드/그림자/간격 전부 제거, WebtoonCutGenerator.tsx 주석 참고. */}
      <div>
        {slots.map((s, i) => {
          // 2026-09-26(후속), 사용자 지적 — "테스트 카드도 마찬가지": 이
          // 슬롯이 지금 프로덕션과 완전히 같은 상태(같은 프롬프트 버전 +
          // 같은 음성 설정)면 "프로덕션에 적용"은 no-op이라 비활성화.
          const info = activeInfos[s.id];
          const unchanged =
            info != null &&
            serverVersion !== null &&
            info.version === serverVersion &&
            productionDefaults?.googleVoice === s.voiceId;
          return (
          <div key={s.id} className="overflow-hidden border-b bg-[var(--surface-card)]" style={{ borderColor: "var(--border-hairline)" }}>
          <CollapsibleSection
            title={`테스트 ${i + 1}`}
            titleExtra={
              activeInfos[s.id] ? (
                <span
                  className="flex-none truncate rounded px-1.5 py-0.5 text-[10px] font-semibold"
                  style={
                    testVersion === activeInfos[s.id]!.version
                      ? { background: "var(--accent-soft)", color: "var(--accent)" }
                      : { background: "var(--surface-sunken)", color: "var(--text-faint)" }
                  }
                  title={testVersion === activeInfos[s.id]!.version ? "채팅에서 사용 중인 버전" : "이 카드에 로드된 버전"}
                >
                  v{activeInfos[s.id]!.version}
                  {activeInfos[s.id]!.label ? ` · ${activeInfos[s.id]!.label}` : ""}
                </span>
              ) : undefined
            }
            badge={
              <div className="flex items-center gap-1.5">
                {onApplyToProduction && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setReviewSlotId(s.id);
                    }}
                    disabled={unchanged || s.status === "pending"}
                    title={unchanged ? "이미 프로덕션과 같은 버전·설정입니다" : undefined}
                    className="ui-btn ui-btn-primary rounded-lg px-2 py-1 text-[10.5px] font-semibold disabled:opacity-50"
                  >
                    프로덕션에 적용
                  </button>
                )}
                {slots.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      removeSlot(s.id);
                    }}
                    className="flex-none rounded p-0.5 text-[var(--text-faint)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-secondary)]"
                    aria-label="삭제"
                    title="삭제"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            }
          >
            <StepTabs
              steps={[
                {
                  key: "prompt",
                  label: "생성 프롬프트",
                  content: (
                    <PromptVersionReference
                      ref={(el) => {
                        promptRefs.current[s.id] = el;
                      }}
                      category={category}
                      name={name}
                      serverVersion={serverVersion}
                      promptHistory={promptHistory}
                      testVersion={testVersion}
                      onTestVersionChange={onTestVersionChange}
                      onServerVersionChange={onServerVersionChange}
                      onPromptHistoryRefresh={onPromptHistoryRefresh}
                      onActiveInfoChange={(info) => setActiveInfos((prev) => ({ ...prev, [s.id]: info }))}
                      bare
                    />
                  ),
                },
                {
                  key: "voice",
                  label: "음성 설정",
                  content: (
                    <div className="flex flex-col gap-2 px-3.5 py-2">
                      <PodcastVoiceSelect
                        value={s.voiceId}
                        disabled={s.status === "pending"}
                        onChange={(voiceId) => updateSlot(s.id, { ...resetAudio, voiceId })}
                      />
                      <textarea
                        value={s.text}
                        disabled={s.status === "pending"}
                        onChange={(e) => updateSlot(s.id, { ...resetAudio, text: e.target.value })}
                        placeholder={placeholder ?? "왼쪽 대본을 복사해 붙여넣으세요"}
                        rows={4}
                        className="ui-input w-full resize-none rounded-lg px-2.5 py-2 text-[12px] leading-relaxed"
                      />
                      <button
                        type="button"
                        onClick={() => handleGenerate(s.id)}
                        disabled={!s.text.trim() || !wsOpen || s.status === "pending"}
                        className="ui-btn ui-btn-primary rounded-lg px-3 py-1.5 text-[12px] font-semibold disabled:opacity-40"
                      >
                        {s.status === "pending" ? "생성 중..." : "생성"}
                      </button>
                      {s.summary && (s.status === "done" || s.status === "pending") && (
                        <p className="text-[10.5px] font-medium text-[var(--text-faint)]">{s.summary}</p>
                      )}
                      {s.status === "done" && s.audioUrl && (
                        <audio controls preload="none" src={s.audioUrl} className="h-9 w-full" />
                      )}
                      {s.status === "error" && s.error && <p className="text-[11px] text-[var(--danger)]">{s.error}</p>}
                    </div>
                  ),
                },
              ]}
            />
          </CollapsibleSection>
          </div>
          );
        })}
      </div>
      {reviewingSlot && (
        <ApplyReviewModal
          category={category}
          name={name}
          // 이 컴포넌트는 이 앱에서 format="podcast"로만 쓰인다(PromptTextLab.tsx
          // 참고) — CmsChannel에 "podcast"가 없어(LatestPublishedContentLink.tsx
          // 주석 참고) 가장 가까운 실제 발행물인 home_player/listen으로 대체.
          channel="home_player"
          urlPath="listen"
          onCancel={() => setReviewSlotId(null)}
          onConfirm={async () => {
            await handleApplyTestToProduction(reviewingSlot);
            setReviewSlotId(null);
          }}
          settingsSummary={
            <div className="ui-card space-y-1.5 rounded-lg p-3 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-faint)]">프롬프트 버전</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeInfos[reviewingSlot.id]
                    ? `v${activeInfos[reviewingSlot.id]!.version}${
                        activeInfos[reviewingSlot.id]!.label ? ` · ${activeInfos[reviewingSlot.id]!.label}` : ""
                      }`
                    : "미확인"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-faint)]">음성 설정</span>
                <span className="font-semibold text-[var(--text-primary)]">{summarize(reviewingSlot)}</span>
              </div>
            </div>
          }
          resultPreview={
            reviewingSlot.status === "done" && reviewingSlot.summary === summarize(reviewingSlot) && reviewingSlot.audioUrl ? (
              <audio controls preload="none" src={reviewingSlot.audioUrl} className="h-9 w-full" />
            ) : (
              <p className="text-[11px] text-[var(--text-faint)]">
                아직 생성된 미리듣기가 없습니다 — 결과 없이 적용하면 프롬프트 버전·음성 설정만 반영됩니다.
              </p>
            )
          }
        />
      )}
    </>
  );
}
