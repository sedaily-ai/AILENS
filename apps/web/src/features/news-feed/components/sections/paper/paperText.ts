import { displayHeadline } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';

// 부제 줄 — context의 "■" 표시를 줄 나눔으로 쓴다(실제 지면 부제처럼 굵은 줄 여러 개). ■가 없으면 한 덩어리.
export function deckLines(context?: string | null): string[] {
  if (!context) return [];
  const parts = context.split('■').map((t) => t.trim()).filter(Boolean);
  return parts.length ? parts : [context.trim()];
}
// 지면용 제목 — 종이 신문처럼 이모지를 뺀다(웹 카드·기사 상세의 제목은 그대로).
export function paperHeadline(headline: string): string {
  return displayHeadline(headline).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim();
}
// 지면 본문 — 레터 형식의 핵심 문장(bullets)을 신문 본문 문단으로 쓴다(홈 데이터는 toLensPreviewSummaries가 900자까지만 남김).
// 지면 자체가 서울경제이므로 문장 앞 "서울경제에 따르면"은 떼고 보인다(표시만, 데이터는 그대로).
export function bodySentences(l: CmsLens): string[] {
  const letter = (l.lenses ?? []).find((f) => f.format === 'letter' || f.label === '레터');
  return (letter?.bullets ?? []).map((b) => b.replace(/^서울경제(?:신문)?에 따르면\s*/, '').trim()).filter(Boolean);
}
// 홈 카드의 두 줄 소개 — 본문 앞부분. 본문이 없으면 부제를 쓴다.
export function cardExcerpt(l: CmsLens): string {
  return (bodySentences(l).join(' ') || deckLines(l.context).join(' ')).slice(0, 160);
}
// 지면 칸에 맞춰 본문 일부만 — 글자 수 예산(budget) 안에서 문단을 앞에서부터 담고, 넘치는 문단은 문장 끝에서 자른다.
// 다 꺼내면 지면이 기사 전문처럼 길어져서(2026-12-21 피드백) 칸마다 예산을 둔다. 나머지는 rest로 넘겨 다음 칸이 이어 쓴다.
export function fitParas(paras: string[], budget: number): { take: string[]; rest: string[] } {
  const take: string[] = [];
  let used = 0;
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    if (used + p.length <= budget) { take.push(p); used += p.length; continue; }
    const sents = p.match(/.+?[.!?。]["”’)]*(?=\s|$)\s*|.+$/g) ?? [p];
    let part = '';
    let k = 0;
    while (k < sents.length && used + part.length + sents[k].length <= budget) { part += sents[k]; k++; }
    if (part.trim()) take.push(part.trim());
    const left = sents.slice(k).join('').trim();
    return { take, rest: [...(left ? [left] : []), ...paras.slice(i + 1)] };
  }
  return { take, rest: [] };
}
// 칸별 글자 수 예산 — 톱 부제 옆, 톱 사진 아래(2단), 둘째·셋째 기사, 오른쪽 톱(사진 있을 때/없을 때)
// 톱·둘째·셋째는 글을 넉넉히 주고 칸 높이에 맞춰 아래를 흐리게 끊는다(.sp-fill). 오른쪽 톱만 글자 수로 자른다.
export const FIT = { lead: 900, second: 600, sidePhoto: 170, sideNoPhoto: 420 };
// 지면 날짜 띠 — "2026년 12월 16일 수요일"
export function fullPaperDate(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()];
  return `${y}년 ${m}월 ${d}일 ${wd}요일`;
}
