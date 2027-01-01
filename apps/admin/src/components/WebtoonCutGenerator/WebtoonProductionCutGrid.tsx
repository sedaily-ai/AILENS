"use client";

import { useEffect, useState } from "react";
import type { SendResult, WsPushBase } from "@/lib/useAdminChatSocket";
import type { WebtoonStoryboardCut } from "@/lib/types";
import { IMAGE_MODELS } from "@/lib/webtoonImageModels";
import { WebtoonPreviewModal } from "./WebtoonPreviewModal";
import { CutGrid } from "./CutGrid";
import { attachCuts, createSlots, previewImages, receiveCut, type RestoredImages } from "./cutSlots";

// 대화별로 다시 마운트되는 발행 설정 화면은 production 키의 결과만 복원한다.
export function WebtoonProductionCutGrid({
  cuts,
  wsOpen,
  send,
  subscribe,
  productionModel,
  bubbleDetectDraft,
  bubbleStyleDraft,
  restoredImages,
}: {
  cuts: WebtoonStoryboardCut[];
  wsOpen: boolean;
  send: (kind: string, data?: unknown) => SendResult;
  subscribe: (listener: (msg: WsPushBase) => void) => () => void;
  productionModel: string | null;
  /** 이미지 설정 탭의 "말풍선 얼굴 회피" 체크 상태(발행 전 값 포함) — 컷 생성 요청에 실어 체크만 해도 바로 확인할 수 있게 한다 */
  bubbleDetectDraft?: boolean;
  /** "웹툰식 말풍선" 체크 상태(발행 전 값 포함) */
  bubbleStyleDraft?: boolean;
  restoredImages?: RestoredImages;
}) {
  const [model, setModel] = useState(productionModel ?? IMAGE_MODELS[0].id);
  const [slots, setSlots] = useState(() => createSlots(cuts, restoredImages?.production));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [prevCuts, setPrevCuts] = useState(cuts);
  if (cuts !== prevCuts) {
    setPrevCuts(cuts);
    setSlots(prev => attachCuts(prev, cuts));
  }

  useEffect(() => subscribe(msg => {
    if (msg.test_id === "production") setSlots(prev => receiveCut(prev, "production", msg));
  }), [subscribe]);

  const images = previewImages(slots);
  return (
    <>
      <CutGrid
        settings={{ id: "production", model, bubbleDetect: bubbleDetectDraft, bubbleStyle: bubbleStyleDraft }}
        slots={slots}
        update={setSlots}
        send={send}
        wsOpen={wsOpen}
        compact
        hasCuts={cuts.length > 0}
        onModelChange={setModel}
      >
        {images.length > 0 && (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            title="생성한 컷을 실제 서비스 화면처럼 이어서 보기"
            className="ui-btn ui-btn-ghost rounded-lg px-2 py-1 text-[10.5px] font-semibold"
          >
            미리보기
          </button>
        )}
      </CutGrid>
      {previewOpen && (
        <WebtoonPreviewModal
          title="프로덕션"
          images={images}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}
