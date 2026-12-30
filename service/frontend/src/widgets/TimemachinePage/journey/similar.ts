import type { MemoryCard } from './memoryCardData';

/** 여러 소식이 한데 담긴 주제어. 주제어가 같다는 것만으로는 비슷하다고 보지 않는다. */
const BROAD = /^(기사|경제|유통|산업|생활|통신|스포츠|교통|기술|문화|광고|금융|식품|사진|공고|IT|관광|소비|교육|외식|자동차)$/;
const JOSA = /(?:에서|에게|으로|까지|부터|보다|처럼|은|는|이|가|을|를|에|의|로|도|와|과|만)$/;
/** 서술어와 물음말. 소재가 아니라 말투가 겹치는 경우를 막는다. */
const PREDICATE = /(?:나|다|까|던|된|할|한|려|지|틴|두고|오른|내린)$|^(?:만명|만원|만대|만장|만개|천명|천원|억원|조원|개월|주년|년만|시간|가격|요금|매출|판매|세일|할인|카드|선물|구간|구매|예약|행사|매장|시장|회사|얼마|언제|어디|무엇|이유|까닭|처음|다시|먼저|새로|오늘|내일|올해|내년|한국|국내|서울)$/;

/** 제목과 주제어에서 소재가 되는 낱말만 고른다. */
export function keywords({ title, subject = '' }: Pick<MemoryCard, 'title' | 'subject'>): Set<string> {
  const words = `${title} ${subject}`.match(/[가-힣]{2,}|[A-Za-z]{2,}/g) ?? [];
  return new Set(words.map(word => {
    const stem = word.replace(JOSA, '');
    return (stem.length >= 2 ? stem : word).toUpperCase();
  }).filter(word => !PREDICATE.test(word)));
}

/** 드문 소재가 겹칠수록 점수가 높다. 이 점수부터 비슷한 카드로 본다. */
const ENOUGH = 4;

export interface CardRow { card: MemoryCard; topic: string; words: Set<string> }
/** year: 모두 같은 해의 비슷한 카드, similar: 다른 해까지 넓힌 비슷한 카드, related: 같은 주제나 같은 무렵의 카드가 섞임. */
export type CardMatch = 'year' | 'similar' | 'related';

/** 두 날짜의 차이. 날짜가 없는 카드는 맨 뒤로 보낸다. */
export const dateGap = (a: string, b: string) => {
  const gap = Math.abs(Date.parse(a) - Date.parse(b));
  return Number.isNaN(gap) ? Number.MAX_SAFE_INTEGER : gap;
};

/**
 * 카드와 함께 보여 줄 카드. 자리를 비우지 않도록 네 단계로 넓혀 가며 채운다.
 * 같은 해의 비슷한 카드 → 다른 해의 비슷한 카드 → 같은 주제의 가까운 날짜 → 가까운 날짜.
 */
export function similarCards(target: CardRow, rows: readonly CardRow[], frequency: ReadonlyMap<string, number>, limit = 2): { items: MemoryCard[]; match: CardMatch } {
  const { card } = target;
  const year = card.dateISO.slice(0, 4);
  const ranked = rows.filter(row => row.card !== card && row.card.title !== card.title && (!card.id || row.card.id !== card.id)).map(row => {
    let score = 0;
    for (const word of row.words) if (target.words.has(word)) score += Math.log(rows.length / (frequency.get(word) ?? 1));
    if (card.subject && row.card.subject === card.subject) score += BROAD.test(card.subject) ? -2 : 2;
    const similar = score >= ENOUGH;
    const step = similar ? (year && row.card.dateISO.startsWith(year) ? 0 : 1) : row.topic === target.topic ? 2 : 3;
    return { card: row.card, score, step, gap: dateGap(row.card.dateISO, card.dateISO) };
  // 같은 해 안에서는 더 비슷한 카드가, 그 밖에서는 더 가까운 때의 카드가 먼저다.
  }).sort((a, b) => a.step - b.step || (a.step === 0 ? b.score - a.score : 0) || a.gap - b.gap || b.score - a.score);
  const seen = new Set<string>();
  const picked = ranked.filter(row => !seen.has(row.card.title) && seen.add(row.card.title)).slice(0, limit);
  const last = Math.max(0, ...picked.map(row => row.step));
  return { items: picked.map(row => row.card), match: last === 0 ? 'year' : last === 1 ? 'similar' : 'related' };
}
