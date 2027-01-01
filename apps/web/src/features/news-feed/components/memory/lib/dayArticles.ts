import { frontArticleHref, frontPageNotice, loadFrontScene } from '../../birthday/lib/birthdayFrontPage';
import { kstTodayStr } from '@/shared/lib/date/date';

// 1면 아래 3단 칼럼과 '그날의 실제 서울경제 기사 3건' 탭에 쓰는 기사 — 서울경제 아카이브에서 그날 지면의 톱기사 3건(스펙 4.1).
// 지어낸 기사는 만들지 않는다. 기사가 없는 날은 빈 상태와 가까운 평일을 안내한다.

export interface MemoryArticle {
  id: string;
  title: string;
  /** 카드·칼럼에 쓰는 2~3줄 요약(원문 앞부분). */
  summary: string;
  /** 모달에 쓰는 조금 더 긴 요지. */
  excerpt: string;
  section: string;
  href: string | null;
}

export type ArticlesState =
  | { status: 'loading' }
  | { status: 'ok'; articles: MemoryArticle[]; /** 보여 준 신문의 날짜가 고른 날짜와 다르면(일요일 등) 그 날짜. */ substitutedFor: string | null }
  | { status: 'empty'; suggestions: string[] }
  | { status: 'error' };

export const ARTICLE_COUNT = 3;

/** 본문 앞부분을 공백을 정리해 max자 안으로. 문장 끝(. 다)에서 끊을 수 있으면 거기서 끊고, 아니면 말줄임표. */
export function summarize(content: string, max: number) {
  const text = content.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('다.'), cut.lastIndexOf('. '));
  return end > max * 0.3 ? cut.slice(0, end + (cut[end] === '다' ? 2 : 1)) : `${cut.trimEnd()}…`;
}

/**
 * 그날 1면 톱기사 제목으로 '세상 × 나'를 잇는 한 줄 질문 — 사연 쓰기의 첫 문장 힌트.
 * 기사 제목은 서울경제 아카이브의 실제 제목만 쓰고, 기사에 없는 사실은 덧붙이지 않는다. 제목이 길면 말줄임표로 줄인다.
 */
export function hintQuestion(title: string) {
  const clean = title.replace(/\s+/g, ' ').trim();
  const short = clean.length > 34 ? `${clean.slice(0, 33).trimEnd()}…` : clean;
  return `그날 1면에는 “${short}” 소식이 있었어요. 그때 나는 어디서 무엇을 하고 있었나요?`;
}

const WEEKEND = new Set([0, 6]);
function shift(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
/** 가까운 평일 — 전날 쪽 하나와 다음날 쪽 하나(주말·오늘 이후는 건너뜀). */
export function nearestWeekdays(date: string, today = kstTodayStr()) {
  const find = (step: 1 | -1) => {
    let day = shift(date, step);
    for (let i = 0; i < 4 && WEEKEND.has(new Date(`${day}T00:00:00Z`).getUTCDay()); i++) day = shift(day, step);
    return day;
  };
  return [find(-1), find(1)].filter(day => day <= today && !WEEKEND.has(new Date(`${day}T00:00:00Z`).getUTCDay()));
}

export async function loadDayArticles(date: string, priority?: { place: string; topic: RegExp }): Promise<ArticlesState> {
  // 창간 전·지면 공백·보관본 이전 날짜는 서버에 묻지 않아도 답이 정해져 있다.
  if (frontPageNotice(date)) return { status: 'empty', suggestions: nearestWeekdays(date) };
  const scene = await loadFrontScene(date).catch(() => null);
  if (!scene) return { status: 'error' };
  const candidates = scene.data.articles.filter(article => article.title.trim());
  // 지도에서만 지명과 사건이 함께 나오는 보도를 우선한다. 같은 점수는 지면 순서를 유지한다.
  if (priority) {
    const score = (article: typeof candidates[number]) => {
      const text = article.title + ' ' + article.content;
      return Number(text.includes(priority.place)) + 2 * Number(priority.topic.test(text))
        + 2 * Number(priority.topic.test(article.title));
    };
    candidates.sort((a, b) => score(b) - score(a));
  }
  const articles = candidates
    .slice(0, ARTICLE_COUNT)
    .map<MemoryArticle>(article => ({
      id: article.news_id, title: article.title.trim(), summary: summarize(article.content, 110), excerpt: summarize(article.content, 320),
      section: article.category?.trim() || '서울경제', href: frontArticleHref(article),
    }));
  if (articles.length === 0) return { status: 'empty', suggestions: nearestWeekdays(date) };
  const shown = scene.data.shown_date;
  return { status: 'ok', articles, substitutedFor: shown && shown !== date ? shown : null };
}
