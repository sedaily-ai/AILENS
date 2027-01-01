import { useEffect, useRef, type KeyboardEvent } from "react";

interface Props {
  input: string;
  setInput: (text: string) => void;
  wsOpen: boolean;
  isGenerating: boolean;
  send: () => void;
  placeholder: string;
}

export function PromptComposer({ input, setInput, wsOpen, isGenerating, send, placeholder }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // 한글 조합 확정용 Enter는 전송하지 않는다.
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    send();
  }

  return (
    <div className="ui-input flex items-end gap-2 rounded-2xl px-3 py-2">
      <textarea
        ref={textareaRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleComposerKeyDown}
        placeholder={!wsOpen ? "연결 중..." : isGenerating ? "응답을 기다리는 중..." : placeholder}
        rows={1}
        disabled={!wsOpen || isGenerating}
        className="max-h-60 min-h-[24px] flex-1 resize-none overflow-y-auto bg-transparent text-[13px] leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)] disabled:opacity-60"
        style={{ border: "none" }}
      />
      <button
        type="button" aria-label="보내기"
        onClick={send}
        disabled={!input.trim() || !wsOpen || isGenerating}
        title={isGenerating ? "응답이 끝난 뒤에 다시 보낼 수 있어요" : undefined}
        className="ui-btn ui-btn-primary flex-none rounded-xl px-3.5 py-2 text-sm font-semibold disabled:opacity-40"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </div>
  );
}
