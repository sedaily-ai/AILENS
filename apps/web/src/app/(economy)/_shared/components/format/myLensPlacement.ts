import { originalYen, yenChoice } from '@/shared/lib/content/yenLetters';

// 편집자가 원문과 카드의 비교 기준을 대조한 기사만 등록한다.
const entries = [
  {
    ...originalYen, card: 'fx-jpy', anchorId: 'yen-20093161',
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

export type MyLensEntry = {
  articleId: string;
  slug: string;
  anchorId: string;
  card: string;
  label: string;
  context?: string;
  basis: string;
  question: string;
};

export function myLensPlacement(
  lens: { id: string; source_url: string | null; my_lens_card?: string },
  blocks: readonly { type: string; text?: string }[],
) {
  const slug = lens.id.normalize('NFC');
  const articleId = lens.source_url?.match(/^https:\/\/www\.sedaily\.com\/article\/(\d{8})$/)?.[1];
  if (!articleId || !blocks.length || blocks.some(b => !['lead', 'p'].includes(b.type) || !b.text?.trim())) return null;
  const registered = entries.find(e => slug === e.slug && articleId === e.articleId);
  const choice = lens.my_lens_card;
  if ((choice === 'fx-jpy' || registered?.card === 'fx-jpy') && !yenChoice(articleId,slug,choice)) return null;
  const length = (list: typeof blocks) => list.reduce((n,b) => n + (b.text?.length ?? 0), 0);
  const total = length(blocks);
  if (registered) {
    if (choice !== undefined && choice !== registered.card) return null;
    const matches = blocks.map(b => b.text?.includes(registered.after) ?? false);
    const index = matches.indexOf(true) + 1;
    const position = length(blocks.slice(0,index)) / total;
    if (index !== registered.paragraph || matches.lastIndexOf(true) !== index - 1
        || position < 0.4 || position > 0.65) return null;
    return {index, entry: registered};
  }
  // 신규 기사는 편집자 선택과 MY LENS의 기사 별칭·번호·카드 등록이 모두 필요하다.
  const template = entries.find(e => e.card === choice);
  if (!template || !/^\d{4}-\d{2}-\d{2}-[가-힣A-Za-z0-9-]+$/.test(slug)
      || entries.some(e => e.slug === slug || e.articleId === articleId)) return null;
  const entry: MyLensEntry = {
    slug, articleId, card: template.card, anchorId: 'my-lens-' + articleId,
    label: template.label, basis: template.basis, question: template.question,
  };
  if (blocks.length <= 3) return {index: blocks.length, entry};
  let offset = 0;
  for (const [i, block] of blocks.entries()) {
    offset += block.text?.length ?? 0;
    if (offset / total >= 0.4 && offset / total <= 0.65) return {index: i + 1, entry};
  }
  return null;
}
