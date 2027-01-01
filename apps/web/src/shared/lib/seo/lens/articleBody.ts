import { parseLetterBlocks, stripMarks, type LetterBlock } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';

function blockText(block: LetterBlock): string {
  switch (block.type) {
    case 'hr': return '';
    case 'ul':
    case 'ol': return block.items.join(' ');
    case 'sub': return [block.head, block.question].join(' ');
    case 'box': return [block.head, block.question, ...block.children.map(blockText)].join(' ');
    case 'compare': return [block.intro, block.a.label, block.a.text, block.b.label, block.b.text, block.outro].join(' ');
    default: return block.text;
  }
}

// 레터를 그리는 공용 파서로 본문을 추출한다. 문단이 없는 기사는 공개 문답을 쓴다.
export function articleBody(lens: Pick<CmsLens, 'lenses' | 'context' | 'headline'>): string {
  const letter = lens.lenses.find(l => l.format === 'letter' || l.label === '레터');
  const paragraphs = parseLetterBlocks(letter?.paragraphs, { headline: lens.headline })
    .map(blockText).filter(text => text.trim() && !text.startsWith('!['));
  const content = paragraphs.length ? paragraphs : lens.lenses.flatMap(l => [l.question, ...l.bullets]);
  return [lens.context, ...content].filter(Boolean).map(stripMarks).join(' ')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/gu, ' ').trim();
}
