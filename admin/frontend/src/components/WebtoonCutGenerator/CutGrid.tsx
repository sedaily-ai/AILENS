import type { ReactNode } from "react";
import { adminApi } from "@/lib/adminClient";
import { CustomSelect } from "@/components/CustomSelect";
import { IMAGE_MODELS } from "@/lib/webtoonImageModels";
import { fillEmptyPrompts, requestCut, type CutSettings, type Slots } from "./cutSlots";

// 서명된 다운로드 주소에 파일명이 지정되어 있어 다른 도메인의 이미지도 저장할 수 있다.
async function downloadImage(url: string, filename: string) {
  try {
    const { download_url } = await adminApi.getMediaDownloadUrl(url, filename);
    const a = document.createElement("a");
    a.href = download_url;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (err) {
    console.error("다운로드 URL 발급 실패", err);
  }
}

interface Props {
  settings: CutSettings;
  slots: Slots;
  update: (change: (prev: Slots) => Slots) => void;
  send: Parameters<typeof requestCut>[2];
  wsOpen: boolean;
  compact: boolean;
  hasCuts: boolean;
  onModelChange: (model: string) => void;
  onEdit?: (index: number) => void;
  children: ReactNode;
}

export function CutGrid({
  settings, slots, update, send, wsOpen, compact, hasCuts, onModelChange, onEdit, children,
}: Props) {
  const generate = (index: number) => {
    if (!wsOpen) return;
    const result = requestCut(slots[index], settings, send);
    if (result) update(prev => ({ ...prev, [index]: { ...prev[index], ...result } }));
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pb-2 pt-2">
        <span className="text-[10.5px] text-[var(--text-faint)]">모델</span>
        <CustomSelect
          value={settings.model}
          onChange={onModelChange}
          options={IMAGE_MODELS.map((m) => ({
            value: m.id,
            label: m.shortLabel ?? m.label,
            badge: m.badge,
            muted: m.notInUse,
          }))}
        />
        <button
          type="button"
          onClick={() => update(fillEmptyPrompts)}
          disabled={!hasCuts}
          title="스토리보드가 만든 컷별 프롬프트를 빈 칸에 한 번에 채웁니다(이미 쓴 칸은 그대로 둠)"
          className="ui-btn ui-btn-ghost rounded-lg px-2 py-1 text-[10.5px] font-semibold disabled:opacity-40"
        >
          스토리보드에서 채우기
        </button>
        {children}
      </div>
      <div className={`grid gap-3 px-3.5 pb-2 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"}`}>
        {Object.values(slots)
          .sort((a, b) => a.index - b.index)
          .map((s) => (
            <div key={s.index} className="ui-card flex flex-col gap-1.5 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-primary)]">컷 {s.index}</span>
                <div className="flex items-center gap-1.5">
                  {s.status === "pending" && <span className="text-[10px] text-[var(--text-muted)]">생성 중</span>}
                  {s.sourceCut && <span className="text-[10px] text-[var(--text-faint)]">스토리보드</span>}
                  {onEdit && s.status === "done" && s.imageUrl && s.bgUrl && s.layout && s.layout.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onEdit(s.index)}
                      className="rounded px-1 py-0.5 text-[10px] font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--surface-card)]"
                      title="말풍선 위치·대사·모양 편집(이미지 재생성 없음, 비용 없음)"
                    >
                      말풍선 편집
                    </button>
                  )}
                  {s.status === "done" && s.imageUrl && (
                    <button
                      type="button"
                      onClick={() => downloadImage(s.imageUrl as string, `cut-${s.index}.png`)}
                      className="rounded p-0.5 text-[var(--text-faint)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-secondary)]"
                      title="이 컷 다운로드"
                      aria-label="이 컷 다운로드"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`aspect-[3/2] w-full overflow-hidden rounded-lg ${
                  s.status === "idle"
                    ? "border border-dashed border-[var(--border-hairline)] bg-[var(--surface-card)]"
                    : "bg-[var(--surface-sunken)]"
                }`}
              >
                {s.status === "done" && s.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 외부(S3) 동적 URL, next/image 도메인 등록 불필요한 실험 화면
                  <img src={s.imageUrl} alt={`컷 ${s.index}`} className="h-full w-full object-contain" />
                ) : s.status === "pending" ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="ui-spinner h-5 w-5" />
                  </div>
                ) : s.status === "error" ? (
                  <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] text-[var(--danger)]">
                    {s.error}
                  </div>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[10px] text-[var(--text-faint)]">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L5 21" />
                    </svg>
                    비어 있음
                  </div>
                )}
              </div>

              {s.status === "done" && s.textCaption !== false && (s.caption ?? s.sourceCut?.narration) && (
                <p className="px-1 py-2 text-[12px] leading-relaxed text-[var(--text-primary)]">{s.caption ?? s.sourceCut?.narration}</p>
              )}
              <textarea
                className="ui-input min-h-[56px] resize-y rounded-md text-[11px]"
                placeholder="왼쪽 장면 연출 텍스트를 복사해 붙여넣으세요"
                value={s.prompt}
                onChange={(e) => {
                  const value = e.target.value;
                  update(prev => ({ ...prev, [s.index]: { ...prev[s.index], prompt: value } }));
                }}
              />

              <button
                type="button"
                className="ui-btn ui-btn-primary"
                disabled={s.status === "pending" || !wsOpen || !s.prompt.trim()}
                onClick={() => generate(s.index)}
              >
                생성
              </button>
            </div>
          ))}
      </div>
    </>
  );
}
