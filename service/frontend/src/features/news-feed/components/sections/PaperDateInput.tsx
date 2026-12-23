import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import styles from './PaperTimeMachine.module.css';

const fields = [
  { name: '연도', unit: '년', size: 4, example: '1995' },
  { name: '월', unit: '월', size: 2, example: '03' },
  { name: '일', unit: '일', size: 2, example: '07' },
];

function pastedDate(text: string) {
  const match = text.trim().match(/^(\d{4})(?:\s*[-./년]\s*|\s+)(\d{1,2})(?:\s*[-./월]\s*|\s+)(\d{1,2})[일.]?$/);
  if (match) return [match[1], match[2].padStart(2, '0'), match[3].padStart(2, '0')];
  if (/^\d{8}$/.test(text)) return [text.slice(0, 4), text.slice(4, 6), text.slice(6)];
  return null;
}

function readable(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

export function PaperDateInput({ value, first, last, onApply, onCancel, onValid, action = '날짜 적용' }: {
  onValid?: (date: string) => void; action?: string; value: string; first: string; last: string; onApply: (date: string) => void; onCancel: () => void;
}) {
  const [parts, setParts] = useState(() => value ? value.split('-') : ['', '', '']);
  const [error, setError] = useState<{ field: number; message: string } | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const hint = useId();
  const [y, m, d] = parts.map(Number);
  const iso = parts.map((part, i) => part.padStart(fields[i].size, '0')).join('-');
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const valid = iso >= first && iso <= last && m >= 1 && m <= 12 && d >= 1 && d <= lastDay;

  useEffect(() => {
    if (valid) onValid?.(iso);
  }, [valid, iso, onValid]);

  function select(index: number) {
    const input = inputs.current[index];
    input?.focus();
    input?.select();
  }
  useEffect(() => { select(0); }, []);

  function fail(field: number, message: string) {
    setError({ field, message });
    select(field);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (parts[0].length !== 4) return fail(0, '연도를 네 자리로 입력해 주세요.');
    if (m < 1 || m > 12) return fail(1, '월은 1부터 12까지 입력해 주세요.');
    if (d < 1 || d > lastDay) return fail(2, `${y}년 ${m}월은 1일부터 ${lastDay}일까지예요.`);
    if (!valid) {
      const bound = iso < first ? first : last;
      const field = bound.split('-').findIndex((part, i) => Number(part) !== Number(parts[i]));
      return fail(field, iso < first ? `${readable(first)}부터 볼 수 있어요.` : `${readable(last)}까지 볼 수 있어요.`);
    }
    onApply(iso);
  }

  function edit(index: number, raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, fields[index].size);
    setError(null);
    setParts(parts.map((part, i) => i === index ? digits : part));
    if (index < 2 && (digits.length === fields[index].size || (index === 1 && Number(digits) > 1))) {
      select(index + 1);
    }
  }

  return (
    <form className="ptm-typed" onSubmit={submit} noValidate>
      <span className={styles.fields}>
        {fields.map(({ name, unit, size, example }, index) => (
          <label key={name} className={styles.field}>
            <input ref={el => { inputs.current[index] = el; }} inputMode="numeric" autoComplete="off"
              enterKeyHint={index < 2 ? 'next' : 'go'} maxLength={size} placeholder={example}
              value={parts[index]} aria-label={name} aria-describedby={hint} aria-invalid={error?.field === index}
              onFocus={e => e.currentTarget.select()}
              onMouseDown={e => {
                if (e.button !== 0) return;
                e.preventDefault();
                select(index);
              }}
              onClick={e => e.currentTarget.select()}
              onChange={e => edit(index, e.currentTarget.value)}
              onPaste={e => {
                const raw = e.clipboardData.getData('text').trim().normalize('NFKC');
                const full = pastedDate(raw);
                e.preventDefault();
                if (full) {
                  setParts(full);
                  setError(null);
                  select(2);
                } else if (/^\d+$/.test(raw) && raw.length <= size) {
                  edit(index, raw);
                } else {
                  fail(index, '날짜를 19950307처럼 입력해 주세요.');
                }
              }}
              onKeyDown={e => {
                if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
                if (index > 0 && e.key === 'Backspace' && !parts[index]) {
                  e.preventDefault();
                  select(index - 1);
                }
                if (index < 2 && ['Enter', '.', '/', '-', ' '].includes(e.key)) {
                  e.preventDefault();
                  select(index + 1);
                }
              }} />
            <span aria-hidden>{unit}</span>
          </label>
        ))}
      </span>
      <span id={hint} className="sr-only">연월일 여덟 자리를 이어 쓰거나 날짜를 붙여넣으세요. {readable(first)}부터 {readable(last)}까지 가능합니다.</span>
      {error && <span role="alert">{error.message}</span>}
      <button type="submit" className="ptm-go">
        {valid && !error && <span>{['일','월','화','수','목','금','토'][new Date(iso).getUTCDay()]}요일</span>}
        {action}<ArrowRight size={16} aria-hidden />
      </button>
    </form>
  );
}
