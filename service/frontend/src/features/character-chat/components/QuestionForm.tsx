import { useLayoutEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';
import { QUESTION_LIMIT } from '../lib/threads';

interface Props {
  name: string;
  text: string;
  busy: boolean;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
}

export function QuestionForm({ name, text, busy, onChange, onSubmit }: Props) {
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    const previous = field.scrollTop;
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
    field.scrollTop = field.selectionEnd === text.length ? field.scrollHeight : previous;
  }, [text]);

  return (
    <form onSubmit={e => {
      e.preventDefault();
      if (!busy && text.trim()) onSubmit(text);
    }}>
      <textarea ref={input} rows={1} aria-label="질문 입력" placeholder={name + '에게 물어보세요'}
        value={text} onChange={e => onChange(e.target.value)} maxLength={QUESTION_LIMIT}
        onKeyDown={e => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
          // 터치 키보드의 줄바꿈 키는 본래 동작을 유지한다.
          if (window.matchMedia('(pointer: coarse)').matches) return;
          e.preventDefault();
          if (!e.repeat) e.currentTarget.form?.requestSubmit();
        }} />
      {text.length >= QUESTION_LIMIT - 30 && <small>{text.length}/{QUESTION_LIMIT}</small>}
      <button type="submit" className="cc-send" disabled={busy || !text.trim()} aria-label="보내기">
        <ArrowUp size={20} strokeWidth={2.4} aria-hidden />
      </button>
    </form>
  );
}
