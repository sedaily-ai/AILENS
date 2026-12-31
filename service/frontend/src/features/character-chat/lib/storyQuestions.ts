import { josa } from '@/shared/lib/content/josa';
import { parseLetterBlocks, stripMarks } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';

const SUMMARY = '이 기사의 핵심은 무엇인가요?';
const PEOPLE = '이 기사에 나온 사람과 회사는 누구인가요?';

/** 소제목을 묻는 말로 바꾼다. 소제목 아래에 답이 되는 본문이 있으므로 기사로 답할 수 있다. */
function askAbout(head: string): string {
  const title = head.replace(/[.?!]+$/, '').trim();
  if (/(?:란|은|는|이|가) 무엇인가$/.test(title)) return `${title}요?`;
  return `‘${title}’${josa(title, '은/는').slice(title.length)} 어떤 내용인가요?`;
}

/** 기사 하나에 질문 세 개. 새로 지어낸 사실 없이 기사의 소제목과 용어 풀이만 쓴다. */
export function storyQuestions(lens: CmsLens): string[] {
  const letter = lens.lenses?.find((f) => f.format === 'letter' || f.label === '레터');
  const blocks = parseLetterBlocks(letter?.paragraphs, { headline: lens.headline });
  const heads = blocks.flatMap((b, i) => (b.type === 'sub' && blocks[i + 1]?.type === 'p' ? [stripMarks(b.head).trim()] : []))
    .filter((h) => h.length >= 4 && h.length <= 40 && h !== '질문');
  const body = blocks.flatMap((b) => (b.type === 'p' || b.type === 'lead' ? [stripMarks(b.text)] : [])).join(' ');
  if (!body) return [];
  const terms = (letter?.keywords ?? []).filter((k) => k.explain && body.includes(k.term))
    .map((k) => `기사에 나온 ‘${k.term}’${josa(k.term, '은/는').slice(k.term.length)} 무슨 뜻인가요?`);
  return [...new Set([...heads.map(askAbout), ...terms, SUMMARY, PEOPLE])].slice(0, 3);
}
