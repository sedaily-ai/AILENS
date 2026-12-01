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
