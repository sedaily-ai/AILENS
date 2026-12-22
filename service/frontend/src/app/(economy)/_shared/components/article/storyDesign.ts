import type { ReadingItem } from './readingQueue';

// 값만 크게 떼어 내도 의미가 바뀌지 않도록 원문의 앞뒤 문구를 함께 렌더링한다.
export function metricIn(text: string) {
  if (text.length > 155 || /마이너스|플러스|포인트|[+−–—]|%p/i.test(text) || /[*“”"‘’<>]|(?:~|∼|부터|에서)\s*\d/.test(text)) return;
  const hits = [...text.matchAll(/(?<![\d.,+−-])(?:약\s*)?\d[\d,]*(?:\.\d+)?(?:%p?|배|조\s*원|억\s*원|만\s*원|GW)(?:\s*(?:이상|이하|초과|미만))?/g)];
  if (hits.length !== 1) return;
  const hit = hits[0];
  if (hit[0].length > 12 || !hit.index || /[~∼\-]/.test(text)) return;
  return {before:text.slice(0,hit.index), value:hit[0], after:text.slice(hit.index+hit[0].length)};
}

export function nextPaths(related: ReadingItem[], latest: ReadingItem[], category?: string | null) {
  const result: {card: ReadingItem; reason: string}[] = [];
  function add(card: ReadingItem | undefined, reason: string) {
    if (card) result.push({card,reason});
  }
  const first = related[0];
  add(first, first && first.label !== first.category ? first.label + ' 더 읽기' : '같은 분야');
  const fresh = latest[0];
  const other = related.slice(1).find(item=>item.category !== category && item.label !== first?.label)
    ?? latest.slice(1).find(item=>item.category !== category && item.category !== fresh?.category);
  add(other, '다른 분야');
  add(fresh, '최신 소식');
  for (const card of [...related, ...latest]) {
    if (result.length === 3) break;
    if (!result.some(item => item.card.id === card.id)) add(card, card.label);
  }
  return result;
}
