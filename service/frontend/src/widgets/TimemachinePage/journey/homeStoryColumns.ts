import type { StoryColumn } from '@/features/news-feed';
import { CURATION_CATEGORIES, curations } from '@/features/news-feed/components/memory/data/curations';
import { episodes } from '@/features/news-feed/components/memory/data/episodes';
import { snackStories } from '@/features/news-feed/components/memory/data/snackStories';
import { chapterId } from '@/features/news-feed/components/memory/lib/chapterId';

/**
 * 홈에 싣는 이야기 — 글을 위에서 아래로 이어 읽는 주제만 고른다(지도·구장·극장 화면은 뺀다).
 * 값은 칸 맨 위에 올릴 글이고, 비슷한 주제가 나란히 서지 않게 순서를 섞었다.
 * 그림은 이야기 표지(covers.webp)의 AI 삽화를 가로로 잘라 public/timemachine/story-art/에 두었다.
 */
export const HOME_TOPICS: Record<string, string> = {
  'cur-snack': 'gum', 'cur-ai': 'story-1', 'cur-seollal': 'story-4', 'cur-books': 'story-3',
  'cur-busan': 'story-3', 'cur-chuseok': 'story-3', 'cur-baduk': 'story-3', 'cur-christmas': 'story-5',
};
const EXCERPT = 150;

function storiesOf(topic: string) {
  const own = episodes.filter((entry) => entry.topic === topic)
    .map((entry, i) => ({ id: chapterId(topic, i), title: entry.title, date: entry.date, text: `${entry.intro} ${entry.ending}` }));
  if (topic !== 'cur-snack') return own;
  return [...snackStories.map(({ id, title, date, paragraphs }) => ({ id: String(id), title, date, text: paragraphs.join(' ') })), ...own];
}

const SHOWN = 3;

/** 오늘 홈에 실을 세 주제. 날마다 다음 세 주제로 넘어가 이틀 연속 같은 주제가 나오지 않는다. */
export function homeStoryColumns(today: string): StoryColumn[] {
  const topics = Object.keys(HOME_TOPICS);
  const start = (Math.floor(Date.parse(today) / 86400000) * SHOWN) % topics.length;
  return [...topics.slice(start), ...topics.slice(0, start)].slice(0, SHOWN).flatMap((topic) => {
    const item = curations.find((entry) => entry.id === topic);
    const stories = storiesOf(topic);
    const lead = stories.find((story) => story.id === HOME_TOPICS[topic]);
    if (!item || !lead) return [];
    const link = ({ id, title, date }: typeof lead) => ({ title, date, href: `/timemachine/topic/${topic}#${id}` });
    return [{
      id: topic,
      category: CURATION_CATEGORIES.find(([key]) => key === item.category)?.[1] ?? '',
      image: `/timemachine/story-art/${topic}.webp`,
      excerpt: lead.text.replaceAll('\n\n', ' ').slice(0, EXCERPT),
      lead: link(lead),
      more: stories.filter((story) => story !== lead).slice(0, 2).map(link),
    }];
  });
}
