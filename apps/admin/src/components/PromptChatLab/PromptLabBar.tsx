"use client";
import { TABS, type PromptLabCategory } from "./PromptLabProvider";

export function PromptLabBar({
  category,
  setCategory,
  close,
}: {
  category: PromptLabCategory;
  setCategory: (next: PromptLabCategory) => void;
  close: () => void;
}) {
  return (
    <div className="prompt-lab-bar ui-divider flex flex-none items-center gap-0.5 overflow-x-auto border-b bg-[var(--surface-sunken)] px-1 py-2 sm:gap-1 sm:px-3">
      <span id="prompt-lab-title" className="sr-only">
        프롬프트 실험
      </span>
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => setCategory(t.id)}
          aria-pressed={category === t.id}
          className="shrink-0 rounded-lg px-1.5 py-1.5 text-[12px] font-semibold transition-colors sm:px-3 sm:text-[12.5px]"
          style={
            category === t.id
              ? {
                  background: "var(--surface-card)",
                  color: "var(--text-primary)",
                }
              : { color: "var(--text-muted)" }
          }
        >
          {t.label}
        </button>
      ))}
      <div className="flex-1" />
      <button
        type="button"
        onClick={close}
        className="hidden shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-card)] sm:inline-flex"
      >
        ← 백오피스로
      </button>
      <button
        type="button"
        onClick={close}
        className="flex-none rounded-lg p-1.5 text-[var(--text-faint)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]"
        aria-label="닫기"
        title="닫기"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
