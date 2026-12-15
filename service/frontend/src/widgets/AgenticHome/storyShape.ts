// 새 홈(뉴스 + 세상의 이야기)이 쓰는 기사 한 건의 모양 — 서버(page.tsx)와 클라이언트가 같이 쓰는 순수 함수만 둔다.
// lens("4가지 시선") 글 하나에는 letter·webtoon·podcast·video 렌더링이 같이 들어 있어, 한 기사를 여러 겹으로 열 재료가 이미 있다.
import { lensPath } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';

export type StoryFormat = 'letter' | 'webtoon' | 'podcast' | 'video';

export const FORMAT_LABEL: Record<StoryFormat, string> = {
  letter: '레터',
  webtoon: '웹툰',
  podcast: '팟캐스트',
  video: '영상',
};

export interface StoryCard {
  id: string;
  href: string;
  headline: string;
  /** 왜 지금인지 — lens.context 그대로(없으면 빈 문자열). */
  context: string;
  date: string;
  category: string;
  photo: string | null;
  /** 서울경제 원문 기사 주소. */
  sourceUrl: string | null;
  /** "뉴스" 겹에 보여 줄 핵심 줄(최대 3). */
  points: string[];
  /** 이 기사가 가진 다른 형식(웹툰·팟캐스트·영상 …). 레터는 기본형이라 뺀다. */
  stories: StoryFormat[];
}

const ORDER: StoryFormat[] = ['webtoon', 'podcast', 'video'];

function pointsOf(lens: CmsLens): string[] {
  const letter = lens.lenses.find((l) => l.format === 'letter') ?? lens.lenses[0];
  const raw = letter ? [letter.question, ...(letter.bullets ?? [])] : [];
  return raw.map((t) => (t ?? '').trim()).filter(Boolean).slice(0, 3);
}

function storiesOf(lens: CmsLens): StoryFormat[] {
  const have = new Set(lens.lenses.map((l) => l.format).filter(Boolean));
  return ORDER.filter((f) => have.has(f));
}

/** 최신순으로 사진이 있는 기사 위주로 n건. 사진이 없는 기사는 사진이 있는 기사가 모자랄 때만 채운다. */
export function toStoryCards(posts: CmsLens[], n = 6): StoryCard[] {
  const time = (l: CmsLens) => l.published_at || l.date || '';
  const sorted = [...posts].sort((a, b) => time(b).localeCompare(time(a)));
  const withPhoto = sorted.filter((l) => l.photo_image_url);
  const without = sorted.filter((l) => !l.photo_image_url);
  return [...withPhoto, ...without].slice(0, n).map((l) => ({
    id: l.id,
    href: lensPath(l),
    headline: l.headline,
    context: (l.context ?? '').trim(),
    date: l.date,
    category: l.category ?? '',
    photo: l.photo_image_url ?? null,
    sourceUrl: l.source_url,
    points: pointsOf(l),
    stories: storiesOf(l),
  }));
}

// ── 질문에 맞는 기사 찾기 (대화 입구의 첫 버전: 검색만 하고 글을 지어내지 않는다) ─────────────────────────────
const FILLER = new Set([
  '알려줘', '알려', '설명해줘', '설명', '쉽게', '어떻게', '무엇', '뭐야', '해줘', '줘', '요즘', '최근', '꼭', '대해', '관련', '있어', '있나', '어때',
  '오늘', '어제', '방금', '최신', '뉴스', '뉴스까지', '소식만', '보여줘', '가지만', '3가지', '알아야', '중요한', '제일', '중', '출근', '전', '전에', '1분', '안에', '볼', '정리해줘', '반영됐어', '기준',
  '출처', '빼고', '간단히',
  '준서처럼', '민철처럼', '하은이', '하은처럼', '소율처럼', '결론부터', '사람', '중심으로',
]);
const LATEST_WORDS = ['오늘', '어제', '방금', '최신', '출근 전에', '1분 안에', '뉴스 3', '꼭 알아야', '핵심'];
const GENERIC_CATEGORY_TOKENS = new Set(['시장', '기업', '산업', '회사', '정부', '정책', '법안', '사회', '사건', '안전', '국제', '해외', '문화', '트렌드', '라이프']);
const CATEGORY_HINTS: Array<[RegExp, string[]]> = [
  [/부동산|아파트|재건축/u, ['부동산']],
  [/시장|증시|주식|코스피|코스닥/u, ['시그널', '금융']],
  [/기업|산업|회사/u, ['산업', '시그널']],
  [/정부|정책|법안/u, ['정치', '경제', '금융']],
  [/사회|사건|안전/u, ['사회']],
  [/국제|해외|미국|중국/u, ['국제']],
  [/문화|트렌드|라이프/u, ['문화']],
];

function tokens(q: string): string[] {
  return q.toLowerCase().split(/[^0-9a-z가-힣]+/).map((t) => t.replace(/(은|는|이|가|을|를|의|에|도|만|와|과|로|으로)$/u, '')).filter((t) => t.length >= 2 && !FILLER.has(t));
}

/** 질문과 겹치는 단어·분야가 많은 기사 순. "오늘"은 주제 단어가 없을 때만 전체 최신으로 해석한다. */
export function rankStories(posts: CmsLens[], q: string, n = 3, prefer: string[] = []): { stories: StoryCard[]; isLatest: boolean } {
  const fav = (s: StoryCard) => (prefer.includes(s.category) ? 1 : 0);
  const hinted = CATEGORY_HINTS.filter(([pattern]) => pattern.test(q)).flatMap(([, categories]) => categories);
  const categoryScore = (s: StoryCard) => (hinted.includes(s.category) ? 1 : 0);
  const base = toStoryCards(posts, posts.length);
  const newestDate = base[0]?.date ?? new Date().toISOString().slice(0, 10);
  const calendar = q.match(/(?:(20\d{2})년\s*)?(\d{1,2})월\s*(\d{1,2})일/u);
  const calendarDate = calendar ? `${calendar[1] ?? newestDate.slice(0, 4)}-${calendar[2].padStart(2, '0')}-${calendar[3].padStart(2, '0')}` : null;
  const previous = new Date(`${newestDate}T00:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const exactDate = q.includes('어제') ? previous.toISOString().slice(0, 10) : (calendarDate && !q.includes('기준') ? calendarDate : null);
  const dateTo = calendarDate && q.includes('기준') ? calendarDate : null;
  const all = base.filter((s) => (!dateTo || s.date <= dateTo) && (!exactDate || s.date === exactDate));
  const byId = new Map(posts.map((p) => [p.id, p] as const));
  const wantsLatest = LATEST_WORDS.some((w) => q.includes(w));
  const toks = tokens(q)
    .filter((t) => !GENERIC_CATEGORY_TOKENS.has(t))
    .filter((t) => !/^20\d{2}년?$|^\d{1,2}(?:월|일)$/u.test(t));
  if (wantsLatest && toks.length === 0) {
    const pool = hinted.length ? all.filter((s) => categoryScore(s)) : all;
    return { stories: [...pool.slice(0, 12)].sort((a, b) => fav(b) - fav(a)).slice(0, n), isLatest: true };
  }
  if (toks.length === 0 && hinted.length === 0) return { stories: all.slice(0, n), isLatest: true };
  const scored = all
    .map((s) => {
      const p = byId.get(s.id);
      const hay = `${s.headline} ${s.context} ${s.points.join(' ')} ${s.category} ${(p?.lenses ?? []).flatMap((l) => l.bullets ?? []).join(' ')}`.toLowerCase();
      const hits = toks.filter((t) => hay.includes(t)).length;
      const inHead = toks.filter((t) => s.headline.toLowerCase().includes(t)).length;
      const score = hits + inHead + categoryScore(s) * 3;
      return { s, score: score > 0 ? score + fav(s) * 0.5 : 0 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (scored.length === 0) return { stories: [], isLatest: false };
  return { stories: scored.slice(0, n).map((x) => x.s), isLatest: wantsLatest };
}
