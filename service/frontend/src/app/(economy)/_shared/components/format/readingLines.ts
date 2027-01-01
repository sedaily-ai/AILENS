// 발언 안의 마침표는 건너뛴다. 닫히지 않은 인용이나 서식은 원문 한 덩어리로 둔다.
export function readingLines(text: string): string[] {
  if (text.length < 80 || text.includes('*')) return [text];
  const pairs: Record<string, string> = { '"': '"', '“': '”', '‘': '’', '(': ')', '「': '」', '『': '』' };
  const closing: string[] = [];
  const lines: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    // 강조 표시(==…==) 안에서는 줄을 나누지 않는다.
    if (char === '=' && text[i + 1] === '=') {
      if (closing[closing.length - 1] === '==') closing.pop(); else closing.push('==');
      i++;
      continue;
    }
    if (char === closing[closing.length - 1]) closing.pop();
    else if (pairs[char]) closing.push(pairs[char]);
    if (closing.length || text[i - 1] !== '다' || !'.!?'.includes(char) || !/\s/.test(text[i + 1] ?? '')) continue;
    while (i + 1 < text.length && /\s/.test(text[i + 1])) i++;
    lines.push(text.slice(start, i + 1));
    start = i + 1;
  }
  if (closing.length) return [text];
  if (start < text.length) lines.push(text.slice(start));
  return lines;
}

export function focusParts(line: string, text?: string) {
  if (!text || typeof text !== 'string' || text.length < 3 || text.length > 32 || line.includes('*') || line.includes('==')) return;
  const index = line.indexOf(text);
  if (index < 0 || index !== line.lastIndexOf(text)) return;
  return { before: line.slice(0, index), text, after: line.slice(index + text.length) };
}
