export const yenArticle = '20093161';

export function yenPlacement(
  lens: { id: string; source_url: string | null },
  blocks: readonly { type: string; text?: string }[],
) {
  if (lens.id !== '2026-09-20-금리-올리고도-엔저-연휴-때-엔화-매수하나'
      || lens.source_url !== 'https://www.sedaily.com/article/' + yenArticle) return null;
  if (blocks.some(b => b.type !== 'lead' && b.type !== 'p')
      || !blocks[3]?.text?.includes('156엔대로의 하락이 그 사례입니다')) return null;
  const length = (list: typeof blocks) => list.reduce((n,b) => n + (b.text?.length ?? 0), 0);
  const position = length(blocks.slice(0,4)) / length(blocks);
  return position >= 0.4 && position <= 0.65 ? 4 : null;
}
