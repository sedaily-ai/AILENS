// 편집자가 원문과 카드의 비교 기준을 대조한 기사만 등록한다.
const entries = [
  {
    articleId: '20093161', card: 'fx-jpy', anchorId: 'yen-20093161',
    slug: '2026-09-20-금리-올리고도-엔저-연휴-때-엔화-매수하나',
    paragraph: 4, after: '156엔대로의 하락이 그 사례입니다',
    label: '기사 속 환율과 엔화 환전',
    context: '기사에서 158엔대에서 156엔대로 내린 환율은 1달러당 엔화 값입니다.',
    basis: '현재 실측 · 한국은행 최근 고시 기준',
    question: '원화로 바꾸면 100엔은 얼마일까요? 여행에 쓸 금액을 골라 보세요.',
  },
  {
    articleId: '20097933', card: 'basket-fruit', anchorId: 'basket-20097933',
    slug: '2026-10-04-경제-9월-생활물가-과일은-내렸는데-채소는-줄줄이-올랐다',
    paragraph: 4, after: '세멸치와 죽방멸치로 나오면서 공급이 늘었어요',
    label: '기사 속 생활물가와 서울 장바구니 가격',
    context: '기사에서는 한국물가정보의 9월 보고서로 과일과 채소 가격이 엇갈린 이유를 살펴봤습니다.',
    basis: '최근 조사 · KAMIS 서울 소매가격',
    question: '서울에서 자주 사는 품목은 1년 전보다 얼마나 달라졌을까요? 아래에서 품목을 골라 보세요.',
  },
] as const;

export type MyLensEntry = typeof entries[number];

export function myLensPlacement(
  lens: { id: string; source_url: string | null },
  blocks: readonly { type: string; text?: string }[],
) {
  const entry = entries.find(e => lens.id.normalize('NFC') === e.slug
    && lens.source_url === 'https://www.sedaily.com/article/' + e.articleId);
  if (!entry || blocks.some(b => b.type !== 'lead' && b.type !== 'p')) return null;
  const matches = blocks.map(b => b.text?.includes(entry.after) ?? false);
  const index = matches.indexOf(true) + 1;
  if (index !== entry.paragraph || matches.lastIndexOf(true) !== index - 1) return null;
  const length = (list: typeof blocks) => list.reduce((n,b) => n + (b.text?.length ?? 0), 0);
  const position = length(blocks.slice(0,index)) / length(blocks);
  return position >= 0.4 && position <= 0.65 ? {index, entry} : null;
}
