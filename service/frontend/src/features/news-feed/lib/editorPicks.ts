import { displayHeadline, lensPath, parseLetterBlocks, stripMarks } from '@ailens/domain';
import { fetchLensBySlug, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { pickedLineHref } from '@/shared/lib/content/pickedLine';
import { plainHeadline } from './plainHeadline';
import { dayTripletsOf, fitsCard, LENS_ORDER, type LensId } from './paperLenses';

/** 에디터가 오늘 기사에서 고른 문장 하나. href는 기사에서 그 문장이 있는 자리다. */
export interface EditorPick { storyId: string; title: string; href: string; line: string; marks: string[]; /** 지난 기사일 때만 '12월 30일'. */ day?: string }
export type EditorPicks = Record<LensId, EditorPick[]>;

const MAX_POSTS = 16;
const LINES = 3;
/** 오늘 기사로 모자랄 때 거슬러 올라가는 지면 수. */
const PAST_DAYS = 5;
/** 홈 위쪽 기사 카드와 같은 제목. 한자 약어를 한글로 푼다. */
const titleOf = (headline: string) => plainHeadline(displayHeadline(headline).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim());

/** 기사 화면에 그대로 보이는 레터 본문만 재료로 쓴다. 그래야 문장을 눌렀을 때 그 자리를 찾을 수 있다. */
function bodyOf(lens: CmsLens): string[] {
  const letter = lens.lenses?.find((f) => f.format === 'letter' || f.label === '레터');
  return parseLetterBlocks(letter?.paragraphs, { headline: lens.headline })
    .flatMap((b) => (b.type === 'lead' || b.type === 'p' ? [stripMarks(b.text.replace(/<[^>]+>/g, ''))] : []));
}

const dayText = (date: string) => { const [, m, d] = date.split('-').map(Number); return `${m}월 ${d}일`; };

/** today(가장 최근 지면 날짜)보다 앞선 기사는 그날 기사에 맞는 문장이 없을 때만 쓴다. */
export function editorPicksOf(lenses: CmsLens[], today = ''): EditorPicks {
  const path = new Map(lenses.map((l) => [l.id, lensPath(l)]));
  const date = new Map(lenses.map((l) => [l.id, l.date]));
  const trip = dayTripletsOf(lenses.map((l) => ({ key: l.id, headline: titleOf(l.headline), sentences: bodyOf(l), past: l.date < today })));
  return Object.fromEntries(LENS_ORDER.map((id) => [id, trip[id].map((t) => ({
    storyId: t.key, title: t.source, line: t.text, marks: t.marks, href: pickedLineHref(path.get(t.key) ?? '/', t.text),
    ...((date.get(t.key) ?? '') < today ? { day: dayText(date.get(t.key) ?? '') } : {}),
  }))])) as unknown as EditorPicks;
}

/** 메인과 에디터 톡이 함께 쓰는 오늘의 문장. 두 화면이 이 함수 하나로 골라 늘 같은 문장을 보인다.
 * 재료는 가장 최근 지면이다. 신문이 없는 날에도 마지막 지면에서 골라 카드가 비지 않는다. */
export async function loadEditorPicks(posts: CmsLens[]): Promise<EditorPicks> {
  const dates = [...new Set(posts.filter((p) => p.paper_section).map((p) => p.date))].sort().reverse();
  const paperOf = (date: string) => posts.filter((p) => p.paper_section && p.date === date).slice(0, MAX_POSTS);
  const withBody = async (list: CmsLens[]) => {
    const details = await Promise.all(list.map((p) => fetchLensBySlug(p.id)));
    return list.flatMap((p, i) => (details[i] ? [{ ...p, lenses: details[i].lenses }] : []));
  };
  const [paper = '', ...past] = dates;
  let pool = await withBody(paperOf(paper));
  let picks = editorPicksOf(pool, paper);
  for (const date of past.slice(0, PAST_DAYS)) {
    if (LENS_ORDER.every((id) => picks[id].length >= LINES && fitsCard(picks[id][0].line))) break;
    pool = [...pool, ...await withBody(paperOf(date))];
    picks = editorPicksOf(pool, paper);
  }
  return picks;
}
