import type { ChatThreadMessage } from "@/lib/types";
import { GOOGLE_VOICES } from "./googleVoices";

export const PODCAST_DEFAULT = "Algieba";
export type ParsedDoc = { provider: "google"; googleVoice: string };

export function validVoice(value: string) {
  return GOOGLE_VOICES.some((v) => v.id === value);
}

export function podcastDoc(voice: string): ParsedDoc {
  if (!validVoice(voice)) throw new Error("Google 성우를 선택해 주세요.");
  return { provider: "google", googleVoice: voice };
}

export function parseDoc(content: string): ParsedDoc | null {
  const fields = new Map<string, string>();
  for (const section of content.split(/^##[ \t]+/m).slice(1)) {
    const [name, ...values] = section.split("\n");
    if (fields.has(name.trim())) return null;
    fields.set(name.trim(), values.join("\n").trim());
  }
  const voice = fields.get("GOOGLE_VOICE") ?? "";
  return fields.get("PROVIDER") === "google" && validVoice(voice) ? podcastDoc(voice) : null;
}

export function buildDoc(data: ParsedDoc): string {
  return `## PROVIDER\ngoogle\n\n## GOOGLE_VOICE\n${podcastDoc(data.googleVoice).googleVoice}`;
}

export interface SlotState {
  id: string;
  text: string;
  status: "idle" | "pending" | "done" | "error";
  audioUrl: string | null;
  error: string | null;
  voiceId: string;
  summary: string | null;
  ownerThreadId: number | null;
}

export function newSlot(voiceId: string = PODCAST_DEFAULT): SlotState {
  return {
    id: "voice-" + crypto.randomUUID(), text: "", status: "idle", audioUrl: null,
    error: null, voiceId, summary: null, ownerThreadId: null,
  };
}

export function restoredSlot(a: NonNullable<ChatThreadMessage["audioPreview"]>): SlotState {
  // 이전 성우 결과도 당시 라벨로 재생한다. 새로 합성할 때만 Google을 쓴다.
  const voice = a.provider === "google" && a.voiceId && validVoice(a.voiceId) ? a.voiceId : PODCAST_DEFAULT;
  return { ...newSlot(voice), text: a.text, status: "done", audioUrl: a.audioUrl, summary: a.summary };
}

export function summarize(s: SlotState) {
  return "Google · " + GOOGLE_VOICES.find((v) => v.id === s.voiceId)?.label;
}

export function previewRequest(s: SlotState) {
  return { format: "podcast", provider: "google", voice_id: s.voiceId, text: s.text, slot_id: s.id };
}

export const resetAudio = { status: "idle", error: null, summary: null, audioUrl: null } as const;
