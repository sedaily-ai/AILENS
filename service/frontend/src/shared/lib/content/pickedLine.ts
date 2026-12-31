// 다른 화면에서 고른 문장을 기사 안에서 찾아 색을 칠한다. 문장은 주소의 # 뒤에 담아 서버와 캐시에는 영향이 없다.
const KEY = '#line=';

export const pickedLineHref = (path: string, line: string) => `${path}${KEY}${encodeURIComponent(line)}`;

export function pickedLineOf(hash: string): string | null {
  if (!hash.startsWith(KEY)) return null;
  try { return decodeURIComponent(hash.slice(KEY.length)).trim() || null; } catch { return null; }
}

/** 화면에 보이는 글자에서 문장의 위치를 찾는다. 굵은 글씨나 용어 풀이로 글자가 여러 조각이어도, 띄어쓰기가 달라도 찾는다. */
export function findLine(root: HTMLElement, line: string): Range | null {
  const target = line.replace(/\s+/g, '');
  if (!target) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('[role="tooltip"], [hidden], style, script, .sr-only') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let flat = '';
  const at: [Text, number][] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    for (let i = 0; i < node.data.length; i++) {
      if (/\s/.test(node.data[i])) continue;
      flat += node.data[i];
      at.push([node, i]);
    }
  }
  const from = flat.indexOf(target);
  if (from < 0) return null;
  let to = from + target.length - 1;
  if (/[.!?]/.test(flat[to + 1] ?? '')) to += 1;
  const range = document.createRange();
  range.setStart(...at[from]);
  range.setEnd(at[to][0], at[to][1] + 1);
  return range;
}
