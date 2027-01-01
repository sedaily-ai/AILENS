import type { BubbleLayout, WebtoonStoryboardCut } from "@/lib/types";
import type { SendResult, WsPushBase } from "@/lib/useAdminChatSocket";

export const SLOT_COUNT = 8;
export type RestoredImages = Record<string, Record<number, {
  imageUrl: string;
  model?: string;
  caption?: string;
  textCaption?: boolean;
}>>;

export interface SlotState {
  index: number;
  prompt: string;
  sourceCut: WebtoonStoryboardCut | null;
  status: "idle" | "pending" | "done" | "error";
  imageUrl: string | null;
  caption?: string;
  textCaption?: boolean;
  bgUrl?: string | null;
  layout?: BubbleLayout[] | null;
  error: string | null;
}

export type Slots = Record<number, SlotState>;

export function createSlots(cuts: WebtoonStoryboardCut[], saved?: RestoredImages[string]): Slots {
  const slots: Slots = {};
  for (let index = 1; index <= SLOT_COUNT; index++) {
    const image = saved?.[index];
    slots[index] = {
      index, prompt: "", sourceCut: null, error: null,
      status: image ? "done" : "idle",
      imageUrl: image?.imageUrl ?? null,
      caption: image?.caption,
      textCaption: image?.textCaption,
    };
  }
  return attachCuts(slots, cuts);
}

// 편집 중이거나 생성이 끝난 칸에도 새 대사와 자막을 연결하되 입력한 문장은 보존한다.
export function attachCuts(slots: Slots, cuts: WebtoonStoryboardCut[]): Slots {
  const next = { ...slots };
  for (const cut of cuts) {
    if (next[cut.cut]) next[cut.cut] = { ...next[cut.cut], sourceCut: cut };
  }
  return next;
}

export function fillEmptyPrompts(slots: Slots): Slots {
  const next = { ...slots };
  for (const slot of Object.values(slots)) {
    if (!slot.prompt.trim() && slot.sourceCut) {
      next[slot.index] = { ...slot, prompt: slot.sourceCut.image_prompt };
    }
  }
  return next;
}

export function previewImages(slots: Slots) {
  return Object.values(slots).sort((a, b) => a.index - b.index).flatMap(s =>
    s.status === "done" && s.imageUrl
      ? [{ index: s.index, url: s.imageUrl, caption: s.textCaption === false ? undefined : (s.caption ?? s.sourceCut?.narration) }]
      : []
  );
}

export interface CutSettings {
  id: string;
  model: string;
  bubbleDetect?: boolean;
  bubbleStyle?: boolean;
}

// 소켓 전송은 클릭 시 한 번만 실행한다. React 상태 갱신 함수에서는 반환값만 반영한다.
export function requestCut(
  slot: SlotState,
  settings: CutSettings,
  send: (kind: string, data?: unknown) => SendResult,
): Pick<SlotState, "status" | "error"> | null {
  if (!slot.prompt.trim() || slot.status === "pending") return null;
  const base = slot.sourceCut;
  const cut = {
    cut: slot.index,
    test_id: settings.id,
    narration: base?.narration ?? "",
    caption: base?.caption ?? "",
    dialogue: base?.dialogue ?? [],
    title: base?.title ?? "",
    title_keyword: base?.title_keyword ?? "",
    closing_caption: base?.closing_caption ?? "",
    camera: "",
    scene: slot.prompt,
    negative_prompt: base?.negative_prompt ?? "",
    image_seed: base?.image_seed ?? null,
    bubble_detect: settings.bubbleDetect,
    bubble_webtoon: settings.bubbleStyle,
  };
  const result = send("cut_image", { cut, model: settings.model });
  if (result.sent) return { status: "pending", error: null };
  const error = result.tooLarge
    ? `요청이 너무 커서(${result.byteLength?.toLocaleString()}바이트) 보낼 수 없습니다 — 내용을 줄여서 다시 시도해 주세요.`
    : "연결이 끊어졌어요 — 자동으로 다시 연결 중입니다. 잠시 후 다시 시도해 주세요.";
  return { status: "error", error };
}

export function receiveCut(slots: Slots, id: string, msg: WsPushBase): Slots {
  if (msg.test_id !== id || typeof msg.cut !== "number") return slots;
  const slot = slots[msg.cut];
  if (!slot) return slots;
  if (msg.type === "cut_image_error" && typeof msg.error === "string") {
    return { ...slots, [msg.cut]: { ...slot, status: "error", error: msg.error } };
  }
  if (msg.type !== "cut_image" || typeof msg.image_url !== "string") return slots;
  return {
    ...slots,
    [msg.cut]: {
      ...slot, status: "done", imageUrl: msg.image_url, error: null,
      caption: typeof msg.caption === "string" ? msg.caption : undefined,
      textCaption: typeof msg.text_caption === "boolean" ? msg.text_caption : undefined,
      bgUrl: typeof msg.bg_url === "string" ? msg.bg_url : null,
      layout: Array.isArray(msg.layout) ? msg.layout : null,
    },
  };
}
