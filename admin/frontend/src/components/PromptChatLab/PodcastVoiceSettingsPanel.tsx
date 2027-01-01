"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { AdminApiError, adminApi } from "@/lib/adminClient";
import { useToast } from "@/components/Toast";
import { GOOGLE_VOICES } from "./googleVoices";
import { buildDoc, parseDoc, type ParsedDoc, PODCAST_DEFAULT } from "./voiceSlotModel";

export type { ParsedDoc } from "./voiceSlotModel";

const samples = [
  [PODCAST_DEFAULT, "부드러운 해설"],
  ["Charon", "차분한 진행"],
  ["Kore", "또렷한 브리핑"],
] as const;

export function PodcastVoiceSelect({ value, onChange, disabled }: {
  value: string; onChange: (voice: string) => void; disabled?: boolean;
}) {
  return (
    <div className="space-y-2 text-sm">
      <label className="block space-y-1.5">
        <span className="font-semibold">Google Gemini TTS 성우</span>
        <select className="ui-input w-full rounded-lg px-3 py-2" disabled={disabled} value={value}
          onChange={(event) => onChange(event.target.value)}>
          {GOOGLE_VOICES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <details className="text-xs leading-relaxed">
        <summary className="cursor-pointer font-medium">한국어 추천 성우 3명 듣기</summary>
        <p className="my-2 text-[var(--text-faint)]">
          Google 공개 예시입니다. Chirp 3 HD로 녹음해 실제 Gemini 음성과 차이가 있습니다.
        </p>
        {samples.map(([id, tone]) => (
          <div key={id} className="space-y-1 py-1.5">
            <div className="flex items-center justify-between">
              <span>{id} · {tone}</span>
              <button type="button" className="ui-btn px-2 py-1" disabled={disabled || id === value}
                onClick={() => onChange(id)}>{id === value ? "선택됨" : "선택"}</button>
            </div>
            <audio controls preload="none" aria-label={id + " 한국어 공개 예시"} className="h-9 w-full"
              src={`https://docs.cloud.google.com/static/text-to-speech/docs/audio/ko-KR-Chirp3-HD-${id}.wav`} />
          </div>
        ))}
      </details>
    </div>
  );
}

export interface PodcastVoiceSettingsPanelHandle {
  applyAndPublish: (data: ParsedDoc) => Promise<void>;
}

export const PodcastVoiceSettingsPanel = forwardRef<PodcastVoiceSettingsPanelHandle, {
  onDefaultsChange: (defaults: ParsedDoc | null) => void;
}>(function PodcastVoiceSettingsPanel({ onDefaultsChange }, ref) {
  const toast = useToast();
  const [current, setCurrent] = useState<ParsedDoc | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "saving" | "error">("loading");

  useEffect(() => {
    let active = true;
    const ready = (data: ParsedDoc | null) => {
      if (!active) return;
      setCurrent(data);
      onDefaultsChange(data);
      setState("ready");
    };
    adminApi.getPrompt("podcast-voice", "published")
      .then((r) => ready(parseDoc(r.active_content)))
      .catch((err) => {
        if (!active) return;
        if (err instanceof AdminApiError && err.status === 404) ready(null);
        else setState("error");
      });
    return () => { active = false; };
  }, [onDefaultsChange]);

  const publish = async (data: ParsedDoc) => {
    if (state !== "ready") throw new Error("음성 설정을 불러온 후 다시 시도하세요.");
    setState("saving");
    try {
      await adminApi.updatePrompt("podcast-voice", "published", buildDoc(data));
      setCurrent(data);
      onDefaultsChange(data);
      toast.show("Google 성우 설정을 저장했습니다.", "success");
    } catch (error) {
      toast.show("성우 설정을 저장하지 못했습니다.", "error");
      throw error;
    } finally {
      setState("ready");
    }
  };
  useImperativeHandle(ref, () => ({ applyAndPublish: publish }));

  return (
    <div className="space-y-1 px-3.5 py-3 text-sm leading-relaxed" role="status">
      {state === "error" ? "발행 설정을 확인할 수 없습니다." :
        state === "loading" ? "설정 확인 중…" : state === "saving" ? "저장 중…" :
        current ? <strong>발행 설정 · Google {current.googleVoice}</strong> :
        <strong>Google 전환 대기 · 추천 성우 {PODCAST_DEFAULT}</strong>}
      <p className="text-xs text-[var(--text-faint)]">
        테스트 카드에서 성우를 비교한 후 ‘프로덕션에 적용’으로 저장하세요. 자동 발행은 별도로 관리합니다.
      </p>
    </div>
  );
});
