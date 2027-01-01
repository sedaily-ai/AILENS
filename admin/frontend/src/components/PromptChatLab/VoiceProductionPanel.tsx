/** 팟캐스트 발행 설정으로 시작하는 Google 성우 미리듣기. */
import { useEffect, useState } from "react";
import { SendResult, WsPushBase } from "@/lib/useAdminChatSocket";
import { PodcastVoiceSelect } from "./PodcastVoiceSettingsPanel";
import { type SlotState, newSlot, summarize, previewRequest, resetAudio } from "./voiceSlotModel";

export function VoiceProductionPanel({
  initialVoice,
  placeholder,
  wsOpen,
  send,
  subscribe,
}: {
  initialVoice?: string;
  placeholder?: string;
  wsOpen: boolean;
  send: (kind: string, data?: unknown) => SendResult;
  subscribe: (listener: (msg: WsPushBase) => void) => () => void;
}) {
  const [slot, setSlot] = useState<SlotState>(() => newSlot(initialVoice));

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === "audio_ready") {
        const m = msg as unknown as { slot_id: string; audio_url: string };
        if (m.slot_id !== slot.id) return;
        setSlot((prev) => ({ ...prev, status: "done", audioUrl: m.audio_url, error: null }));
      } else if (msg.type === "audio_error") {
        const m = msg as unknown as { slot_id: string; message: string };
        if (m.slot_id !== slot.id) return;
        setSlot((prev) => ({ ...prev, status: "error", error: m.message }));
      }
    });
  }, [slot.id, subscribe]);

  const handleGenerate = () => {
    if (!slot.text.trim() || !wsOpen || slot.status === "pending") return;
    const result = send("synthesize_audio", previewRequest(slot));
    if (!result.sent) {
      const error = result.tooLarge
        ? `요청이 너무 커서(${result.byteLength?.toLocaleString()}바이트) 보낼 수 없습니다 — 내용을 줄여서 다시 시도해 주세요.`
        : "연결이 끊어졌어요 — 자동으로 다시 연결 중입니다. 잠시 후 다시 시도해 주세요.";
      setSlot((prev) => ({ ...prev, status: "error", error }));
      return;
    }
    setSlot((prev) => ({ ...prev, status: "pending", error: null, summary: summarize(prev) }));
  };

  return (
    <div className="flex flex-col gap-2 px-3.5 py-2">
      <PodcastVoiceSelect
        value={slot.voiceId}
        disabled={slot.status === "pending"}
        onChange={(voiceId) => setSlot((prev) => ({ ...prev, ...resetAudio, voiceId }))}
      />
      <textarea
        value={slot.text}
        disabled={slot.status === "pending"}
        onChange={(e) => setSlot((prev) => ({ ...prev, ...resetAudio, text: e.target.value }))}
        placeholder={placeholder ?? "왼쪽 대본을 복사해 붙여넣으세요"}
        rows={4}
        className="ui-input w-full resize-none rounded-lg px-2.5 py-2 text-[12px] leading-relaxed"
      />
      <button
        type="button"
        onClick={handleGenerate}
        disabled={!slot.text.trim() || !wsOpen || slot.status === "pending"}
        className="ui-btn ui-btn-primary rounded-lg px-3 py-1.5 text-[12px] font-semibold disabled:opacity-40"
      >
        {slot.status === "pending" ? "생성 중..." : "미리듣기 생성"}
      </button>
      {slot.summary && (slot.status === "done" || slot.status === "pending") && (
        <p className="text-[10.5px] font-medium text-[var(--text-faint)]">{slot.summary}</p>
      )}
      {slot.status === "done" && slot.audioUrl && (
        <audio controls preload="none" src={slot.audioUrl} className="h-9 w-full" />
      )}
      {slot.status === "error" && slot.error && <p className="text-[11px] text-[var(--danger)]">{slot.error}</p>}
    </div>
  );
}
