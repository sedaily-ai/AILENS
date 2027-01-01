"use client";

import { useEffect, useRef, useState } from "react";
import { adminApi } from "@/lib/adminClient";
import type { SendResult, WsPushBase } from "@/lib/useAdminChatSocket";
import type { PromptHistoryEntry, WebtoonStoryboardCut } from "@/lib/types";
import { IMAGE_MODELS } from "@/lib/webtoonImageModels";
import { BubbleEditorModal } from "./BubbleEditorModal";
import { WebtoonPreviewModal } from "./WebtoonPreviewModal";
import { CollapsibleSection } from "../PromptChatLab/CollapsibleSection";
import { PromptVersionReference, type PromptVersionReferenceHandle } from "../PromptChatLab/PromptVersionReference";
import { ApplyReviewModal } from "../PromptChatLab/ApplyReviewModal";
import { StepTabs } from "../PromptChatLab/StepTabs";
import { CutGrid } from "./CutGrid";
import { attachCuts, createSlots, previewImages, receiveCut, SLOT_COUNT, type Slots, type RestoredImages } from "./cutSlots";

interface TestState {
  id: string;
  model: string;
  bubbleDetect: boolean;
  bubbleStyle: boolean;
  slots: Slots;
}

function _newTestId(): string {
  return `test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function _emptyTest(cuts: WebtoonStoryboardCut[], bubbleDetect = false, bubbleStyle = false): TestState {
  return { id: _newTestId(), model: IMAGE_MODELS[0].id, bubbleDetect, bubbleStyle, slots: createSlots(cuts) };
}

export function WebtoonCutGenerator({
  cuts,
  compact = false,
  stickyTop = 0,
  threadId = null,
  restoredImages,
  wsOpen,
  send,
  subscribe,
  onApplyModelToProduction,
  productionBubbleDetect = false,
  productionBubbleStyle = false,
  productionModel,
  serverVersion,
  promptHistory,
  testVersion,
  onTestVersionChange,
  onServerVersionChange,
  onPromptHistoryRefresh,
  category,
  name,
}: {
  cuts: WebtoonStoryboardCut[];
  /** true면 텍스트 페이지 우측 레일에 끼워 넣는 좁은 레이아웃(2열) —
   *  false(기본)면 넓은 화면 전체를 쓰는 그리드(별도 페이지/전체 화면용). */
  compact?: boolean;
  /** 2026-09-27 — 사용자 지적: "테스트 추가 부분.. 고정해야겠네.. 스크롤
   *  내리면 사라지네": "테스트" 경계 띠를 sticky로 고정하되, 그 위에
   *  이미 sticky인 프로덕션 카드(높이가 접힘/펼침·드래그로 계속 바뀜)와
   *  겹치지 않으려면 그 카드의 실측 높이만큼 아래로 내려서 붙여야 한다 —
   *  부모(PromptChatLab.tsx)가 ResizeObserver로 잰 값을 그대로 넘긴다. */
  stickyTop?: number;
  /** 2026-09-24 — 지금 열려있는 대화 스레드 id(부모가 useChatLabThread로
   *  들고 있는 값 그대로). 이게 바뀌면(다른 대화를 열거나 "새 대화") 이
   *  화면의 테스트 목록을 전부 리셋하고 restoredImages로 다시 채운다 —
   *  사용자 지적: "대화 하고 나갔다 오면... 웹툰 등... 사라지는데...
   *  나머지들도 다 남으면 좋지." threadId를 안 주면(다른 화면에서 재사용
   *  시) 리셋 로직 자체가 안 켜진다(기본값 null, prevThreadId와 항상
   *  같아서 effect가 안 도는 것과 동일 — 기존 동작 그대로 유지). */
  threadId?: number | null;
  /** 테스트 id → 컷 번호 → 이 대화에서 이미 생성해둔 이미지. openThread가
   *  저장된 imagePreview 메시지들을 testId별로 모아 내려준다(PromptChatLab.tsx
   *  참고). 2026-09-26 — 테스트가 여러 개로 늘어나면서 컷 번호 하나만으론
   *  키가 부족해졌다(테스트 여러 개가 같은 번호를 동시에 쓸 수 있음). */
  restoredImages?: RestoredImages;
  /** 소켓 연결 자체는 부모(PromptChatLab)가 useAdminChatSocket()으로 한 번만
   *  만들어 내려준다 — 2026-09-16 리팩토링 감사, 이 컴포넌트가 따로
   *  WebSocket을 열면 같은 화면에 소켓이 2개가 된다(그 훅 docstring 참고). */
  wsOpen: boolean;
  send: (kind: string, data?: unknown) => SendResult;
  subscribe: (listener: (msg: WsPushBase) => void) => () => void;
  /** 2026-09-26(후속), 사용자 지적 — "생성 프롬프트에서도 프로덕션 적용,
   *  이미지 생성 컷에서도 프로덕션 적용 이렇게 따로 있는게 아니고...
   *  테스트 카드에서 적용할 수 있게": "테스트 N" 카드 레벨의 통합
   *  "프로덕션에 적용" 버튼이 부른다 — 값만 채우는 게 아니라 그 자리에서
   *  바로 이미지 모델을 발행까지 한다(WebtoonImageSettingsPanel.tsx::
   *  applyAndPublish). Promise를 돌려줘야 프롬프트 버전 활성화와 함께
   *  묶어 기다릴 수 있다. */
  onApplyModelToProduction?: (model: string, bubbleDetect: boolean, bubbleStyle: boolean) => Promise<void>;
  productionBubbleStyle?: boolean;
  /** 프로덕션에 발행돼 있는 말풍선 얼굴 회피 값 */
  productionBubbleDetect?: boolean;
  /** 2026-09-26(후속), 사용자 지적 — "테스트 카드도 마찬가지"(프로덕션
   *  카드에 이어): 지금 실제 발행된 이미지 모델 — 카드의 프롬프트 버전과
   *  모델이 둘 다 이미 이 값과 같으면 "프로덕션에 적용"이 no-op이라
   *  비활성화한다. 아직 안 불러왔으면(null) 판단을 보류하고 버튼을
   *  켜둔다(모른다고 임의로 막지 않음). */
  productionModel: string | null;
  /** 2026-09-26, 최종 형태 — VoicePreviewGenerator.tsx와 동일 원칙(카드마다
   *  독립된 프롬프트 편집 초안, PromptVersionReference.tsx 참고). */
  serverVersion: number | null;
  promptHistory: PromptHistoryEntry[];
  testVersion: number | null;
  onTestVersionChange: (version: number | null) => void;
  onServerVersionChange: (version: number) => void;
  onPromptHistoryRefresh: () => void;
  category: string;
  name: string;
}) {
  const [tests, setTests] = useState<TestState[]>(() => [_emptyTest(cuts)]);
  // 말풍선 편집 모달 대상(2026-10-02)
  const [editing, setEditing] = useState<{ testId: string; slotIndex: number } | null>(null);
  // 실제 화면 미리보기 모달 대상(테스트 카드 id)
  const [previewTestId, setPreviewTestId] = useState<string | null>(null);
  // 2026-09-26, 사용자 지적 — "테스트 카드에 해당 테스트에서 어떤 버전을
  // 활성화 했는지 미리보기처럼 있으면... 지금 테스트 1, 테스트 2 이런식
  // 으로만 되어있으니 정보가 부족": 각 카드의 PromptVersionReference가
  // 지금 로드해 둔 버전을 여기 모아, 토글을 펼치지 않아도 "테스트 N"
  // 헤더에서 바로 보이게 한다(카드별 독립 상태라 testId로 키를 잡는다).
  const [activeInfos, setActiveInfos] = useState<Record<string, { version: number; label: string | null } | null>>({});
  // 2026-09-26(후속), 사용자 지적 — "생성 프롬프트에서도 프로덕션 적용,
  // 이미지 생성 컷에서도 프로덕션 적용 이렇게 따로 있는게 아니고... 테스트
  // 카드에서 적용할 수 있게": 카드마다 PromptVersionReference의 활성화
  // 능력(activateIfNeeded)을 ref로 붙잡아뒀다가, 카드 레벨의 "프로덕션에
  // 적용" 버튼이 프롬프트 버전+이미지 모델을 한 번에 적용한다.
  const promptRefs = useRef<Record<string, PromptVersionReferenceHandle | null>>({});
  const handleApplyTestToProduction = async (t: TestState) => {
    await promptRefs.current[t.id]?.activateIfNeeded();
    await onApplyModelToProduction?.(t.model, t.bubbleDetect, t.bubbleStyle);
  };
  // 2026-09-26 — window.confirm 한 줄짜리 확인을 검토 모달로 교체(사용자
  // 요청: "현재 설정한 것들 최종적으로 검토를 하도록 하고, 해당 테스트에서
  // 출력된 결과도 같이 보면서 검토하도록"). id만 들고 있다가 tests에서
  // 매번 다시 찾아써서, 모달이 열려 있는 동안 컷이 마저 완성돼도 미리보기가
  // 최신 상태를 반영한다.
  const [reviewTestId, setReviewTestId] = useState<string | null>(null);
  const reviewingTest = tests.find((t) => t.id === reviewTestId) ?? null;

  // 새 대화를 복원한 뒤에 같은 렌더에서 도착한 스토리보드를 연결한다.
  const [prevThreadId, setPrevThreadId] = useState(threadId);
  if (threadId !== prevThreadId) {
    setPrevThreadId(threadId);
    setTests(() => {
      // "production" 키는 여기서 뺀다 — 그 산출물은 이제 이 컴포넌트가
      // 아니라 프로덕션 카드 자체(WebtoonProductionCutGrid, PromptChatLab.tsx
      // "이미지 설정" 탭 안)가 관리한다. 같은 restoredImages를 공유해서
      // 저장돼 있을 순 있지만, 여기 "테스트 N" 번호 매김에는 안 섞는다.
      const entries = (restoredImages ? Object.entries(restoredImages) : []).filter(([testId]) => testId !== "production");
      if (entries.length === 0) return [_emptyTest(cuts, productionBubbleDetect, productionBubbleStyle)];
      return entries.map(([testId, cutMap]) => {
        const slots = createSlots(cuts, cutMap);
        return { id: testId, model: IMAGE_MODELS[0].id, bubbleDetect: productionBubbleDetect, bubbleStyle: productionBubbleStyle, slots };
      });
    });
  }

  const [prevCuts, setPrevCuts] = useState(cuts);
  if (cuts !== prevCuts) {
    setPrevCuts(cuts);
    setTests(prev => prev.map(t => ({ ...t, slots: attachCuts(t.slots, cuts) })));
  }

  const addTest = () => setTests((prev) => [...prev, _emptyTest(cuts, productionBubbleDetect, productionBubbleStyle)]);
  const removeTest = (testId: string) =>
    setTests((prev) => (prev.length > 1 ? prev.filter((t) => t.id !== testId) : prev));
  const setTestModel = (testId: string, model: string) =>
    setTests((prev) => prev.map((t) => (t.id === testId ? { ...t, model } : t)));

  useEffect(() => subscribe(msg => {
    if (msg.type !== "cut_image" && msg.type !== "cut_image_error") return;
    if (!msg.test_id || msg.test_id === "production") return;
    setTests(prev => prev.map(t =>
      t.id === msg.test_id ? { ...t, slots: receiveCut(t.slots, t.id, msg) } : t
    ));
  }), [subscribe]);

  // 전체 다운로드 — 컷 순서대로 이름을 붙여(컷1.png ~ 컷8.png) zip 하나로 받는다(2026-10-02, 낱장 8번 다운로드를 대체).
  const handleDownloadAll = async (t: TestState) => {
    const doneSlots = Object.values(t.slots)
      .filter((s) => s.status === "done" && s.imageUrl)
      .sort((a, b) => a.index - b.index);
    if (doneSlots.length === 0) return;
    const testNo = tests.findIndex((x) => x.id === t.id) + 1;
    try {
      const { download_url } = await adminApi.createMediaZip(
        doneSlots.map((s) => ({ url: s.imageUrl as string, name: `컷${s.index}.png` })),
        `웹툰_테스트${testNo}.zip`
      );
      const a = document.createElement("a");
      a.href = download_url;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error("전체 다운로드 실패", err);
    }
  };

  const renderModelAndGrid = (t: TestState) => (
    <CutGrid
      settings={t}
      slots={t.slots}
      update={change => setTests(prev => prev.map(test =>
        test.id === t.id ? { ...test, slots: change(test.slots) } : test
      ))}
      send={send}
      wsOpen={wsOpen}
      compact={compact}
      hasCuts={cuts.length > 0}
      onModelChange={model => setTestModel(t.id, model)}
      onEdit={slotIndex => setEditing({ testId: t.id, slotIndex })}
    >
      <span className="text-[10.5px] text-[var(--text-faint)]">말풍선 없는 만평 · 설명은 그림 아래 표시</span>
    </CutGrid>
  );

  return (
    <>
      {/* 2026-09-26 — "테스트" 묶음 토글 자체를 없앴다(VoicePreviewGenerator.tsx/
          VideoCardGenerator.tsx와 동일 이유·동일 결정, 그 파일 주석 참고). */}
      {/* 2026-09-27(후속) — 사용자 지적: "이렇게 펼치면.. 구분이 어려울 수
          있어서.. 테스트 추가 부분을 배경 색을 주면 구분이 좀 더 괜찮을지도":
          테두리 하나로는 내용이 길어져 펼쳤을 때(프로덕션·테스트 둘 다
          펼친 상태) 경계가 묻힌다 — 선 대신(혹은 겸해서) 옅은 회색 배경
          띠로 만들고, "테스트" 라벨을 왼쪽에 둬 이 지점부터 테스트
          섹션이라는 걸 명확히 한다. "+ 테스트 추가" 버튼도 이 띠 안에
          자연스럽게 속하니 "이게 프로덕션 건가 테스트 건가" 모호함도
          같이 없어진다. */}
      <div
        className="sticky z-10 flex items-center justify-between border-b px-2.5 py-1.5"
        style={{ top: stickyTop, background: "var(--surface-sunken)", borderColor: "var(--border-hairline)" }}
      >
        <span className="text-[10.5px] font-semibold text-[var(--text-faint)]">테스트</span>
        <button
          type="button"
          onClick={addTest}
          className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
        >
          + 테스트 추가
        </button>
      </div>
      {/* 2026-09-27(후속) — "여백 틈 자체가 없는 디자인.. 카드처럼
          하지말구.. 그림자도 필요없고요": 간격을 줄이는 대신 아예
          없앴다. 각 테스트도 "떠있는 카드"가 아니라 border-b 헤어라인
          으로만 구분되는 섹션이다(PromptChatLab.tsx 프로덕션 카드와
          동일 원칙, 그 파일 주석 참고). */}
      <div>
        {tests.map((t, ti) => {
          const orderedSlots = Object.values(t.slots).sort((a, b) => a.index - b.index);
          const doneCount = orderedSlots.filter((s) => s.status === "done" && s.imageUrl).length;
          // 2026-09-26(후속), 사용자 지적 — "테스트 카드도 마찬가지": 이
          // 카드가 지금 프로덕션과 완전히 같은 상태(같은 프롬프트 버전 +
          // 같은 이미지 모델)면 "프로덕션에 적용"은 no-op이라 비활성화.
          const info = activeInfos[t.id];
          const unchanged =
            info != null &&
            serverVersion !== null &&
            info.version === serverVersion &&
            productionModel !== null &&
            t.model === productionModel &&
            t.bubbleDetect === productionBubbleDetect &&
            t.bubbleStyle === productionBubbleStyle;
          return (
            <div key={t.id} className="overflow-hidden border-b bg-[var(--surface-card)]" style={{ borderColor: "var(--border-hairline)" }}>
            <CollapsibleSection
              title={`테스트 ${ti + 1}`}
              titleExtra={
                activeInfos[t.id] ? (
                  <span
                    className="flex-none truncate rounded px-1.5 py-0.5 text-[10px] font-semibold"
                    style={
                      testVersion === activeInfos[t.id]!.version
                        ? { background: "var(--accent-soft)", color: "var(--accent)" }
                        : { background: "var(--surface-sunken)", color: "var(--text-faint)" }
                    }
                    title={testVersion === activeInfos[t.id]!.version ? "채팅에서 사용 중인 버전" : "이 카드에 로드된 버전"}
                  >
                    v{activeInfos[t.id]!.version}
                    {activeInfos[t.id]!.label ? ` · ${activeInfos[t.id]!.label}` : ""}
                  </span>
                ) : undefined
              }
              badge={
                <div className="flex items-center gap-1.5">
                  {/* 2026-09-26(후속), 사용자 지적 — "생성 프롬프트에서도
                      프로덕션 적용, 이미지 생성 컷에서도 프로덕션 적용
                      이렇게 따로 있는게 아니고... 테스트 카드에서 적용할
                      수 있게, 테스트 1 카드에서 바로 보이게": 이 카드
                      전체(프롬프트 버전 + 이미지 모델)를 한 번에
                      프로덕션에 적용하는 유일한 버튼. */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setReviewTestId(t.id);
                    }}
                    disabled={unchanged}
                    title={unchanged ? "이미 프로덕션과 같은 버전·모델입니다" : undefined}
                    className="ui-btn ui-btn-primary rounded-lg px-2 py-1 text-[10.5px] font-semibold disabled:opacity-50"
                  >
                    프로덕션에 적용
                  </button>
                  {doneCount > 0 && (
                    <span className="text-[10.5px] font-medium text-[var(--text-faint)]">완료 {doneCount}/{SLOT_COUNT}</span>
                  )}
                  {doneCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setPreviewTestId(t.id);
                      }}
                      className="ui-btn ui-btn-ghost rounded-lg px-2 py-1 text-[10.5px] font-semibold"
                      title="생성한 컷을 실제 서비스 화면처럼 이어서 보기"
                    >
                      미리보기
                    </button>
                  )}
                  {doneCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleDownloadAll(t);
                      }}
                      className="ui-btn ui-btn-ghost rounded-lg px-2 py-1 text-[10.5px] font-semibold"
                    >
                      전체 다운로드
                    </button>
                  )}
                  {tests.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        removeTest(t.id);
                      }}
                      className="flex-none rounded p-0.5 text-[var(--text-faint)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-secondary)]"
                      aria-label="테스트 삭제"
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
                          promptRefs.current[t.id] = el;
                        }}
                        category={category}
                        name={name}
                        serverVersion={serverVersion}
                        promptHistory={promptHistory}
                        testVersion={testVersion}
                        onTestVersionChange={onTestVersionChange}
                        onServerVersionChange={onServerVersionChange}
                        onPromptHistoryRefresh={onPromptHistoryRefresh}
                        onActiveInfoChange={(info) => setActiveInfos((prev) => ({ ...prev, [t.id]: info }))}
                        bare
                      />
                    ),
                  },
                  {
                    key: "image",
                    label: "이미지 생성",
                    content: renderModelAndGrid(t),
                  },
                ]}
              />
            </CollapsibleSection>
            </div>
          );
        })}
      </div>
      {reviewingTest && (
        <ApplyReviewModal
          category={category}
          name={name}
          channel="webtoon"
          urlPath="webtoon"
          onCancel={() => setReviewTestId(null)}
          onConfirm={async () => {
            await handleApplyTestToProduction(reviewingTest);
            setReviewTestId(null);
          }}
          settingsSummary={
            <div className="ui-card space-y-1.5 rounded-lg p-3 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-faint)]">프롬프트 버전</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeInfos[reviewingTest.id]
                    ? `v${activeInfos[reviewingTest.id]!.version}${
                        activeInfos[reviewingTest.id]!.label ? ` · ${activeInfos[reviewingTest.id]!.label}` : ""
                      }`
                    : "미확인"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-faint)]">이미지 모델</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {IMAGE_MODELS.find((m) => m.id === reviewingTest.model)?.shortLabel ??
                    IMAGE_MODELS.find((m) => m.id === reviewingTest.model)?.label ??
                    reviewingTest.model}
                </span>
              </div>
            </div>
          }
          resultPreview={
            (() => {
              const doneSlots = Object.values(reviewingTest.slots)
                .filter((s) => s.status === "done" && s.imageUrl)
                .sort((a, b) => a.index - b.index);
              if (doneSlots.length === 0) {
                return (
                  <p className="text-[11px] text-[var(--text-faint)]">
                    아직 생성된 컷이 없습니다 — 결과 없이 적용하면 프롬프트 버전·이미지 모델 설정만 반영됩니다.
                  </p>
                );
              }
              return (
                <div className="grid grid-cols-4 gap-1.5">
                  {doneSlots.map((s) => (
                    <div key={s.index} className="aspect-[3/2] overflow-hidden rounded-md bg-[var(--surface-sunken)]">
                      {/* eslint-disable-next-line @next/next/no-img-element -- 외부(S3) 동적 URL, next/image 도메인 등록 불필요한 실험 화면 */}
                      <img src={s.imageUrl as string} alt={`컷 ${s.index}`} className="h-full w-full object-contain" />
                    </div>
                  ))}
                </div>
              );
            })()
          }
        />
      )}
      {previewTestId && (() => {
        const t = tests.find((x) => x.id === previewTestId);
        if (!t) return null;
        const images = previewImages(t.slots);
        return <WebtoonPreviewModal title={`테스트 ${tests.indexOf(t) + 1}`} images={images} onClose={() => setPreviewTestId(null)} />;
      })()}
      {editing && (() => {
        const t = tests.find((x) => x.id === editing.testId);
        const s = t?.slots[editing.slotIndex];
        if (!t || !s || !s.imageUrl || !s.bgUrl || !s.layout) return null;
        const base = s.sourceCut;
        return (
          <BubbleEditorModal
            cutNumber={s.index}
            imageUrl={s.imageUrl}
            bgUrl={s.bgUrl}
            layout={s.layout}
            baseCut={{
              narration: base?.narration ?? "",
              caption: base?.caption ?? "",
              title: base?.title ?? "",
              title_keyword: base?.title_keyword ?? "",
              closing_caption: base?.closing_caption ?? "",
            }}
            dialogue={base?.dialogue ?? []}
            onClose={() => setEditing(null)}
            onApply={(url, layout, dialogue) =>
              setTests((prev) =>
                prev.map((x) =>
                  x.id !== editing.testId
                    ? x
                    : {
                        ...x,
                        slots: {
                          ...x.slots,
                          [editing.slotIndex]: {
                            ...x.slots[editing.slotIndex],
                            imageUrl: url,
                            layout,
                            sourceCut: x.slots[editing.slotIndex].sourceCut
                              ? { ...(x.slots[editing.slotIndex].sourceCut as WebtoonStoryboardCut), dialogue }
                              : null,
                          },
                        },
                      }
                )
              )
            }
          />
        );
      })()}
    </>
  );
}
