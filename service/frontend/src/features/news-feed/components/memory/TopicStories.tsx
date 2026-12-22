import { AwayTicket, StreamPhotos } from './FeatureGraphics';
import Link from 'next/link';
import { ArrowUpRight, Maximize2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { newspaperImageUrl } from '../birthday/lib/newspaperUrls';
import { frontArticleHref } from '../birthday/lib/birthdayFrontPage';
import { EpisodeArt } from './EpisodeArt';
import type { Curation } from './data/curations';
import { snackStories } from './data/snackStories';
import { episodes, type Episode, type FeatureSection } from './data/episodes';
import { editionUrl } from './lib/editionUrl';
import { SeriesReader, type SeriesStory } from './SeriesReader';
import s from './topicStories.module.css';
import a from './archiveSequence.module.css';

function chapterId(topic: string, index: number) {
  return 'story-' + (index + 1 + (topic === 'cur-snack' ? snackStories.length : 0));
}

type Feature = SeriesStory & Episode;

export function storiesFor(item: Curation): Feature[] {
  const palette = ['gum', 'team', 'price', 'rose'];
  const first = ['ramen','holiday','car'].includes(item.interest) ? 2
    : ['seoul','baseball','ai'].includes(item.interest) ? 1
    : ['drama','movies','christmas'].includes(item.interest) ? 3 : 0;
  return episodes.filter(entry => entry.topic === item.id).map((entry, i) => ({
    ...entry,
    id: chapterId(entry.topic, i),
    label: entry.short + ' · ' + entry.date.slice(0, 4),
    tone: palette[(first + i) % palette.length],
    crop: entry.box.map(value => value * 440) as Feature['crop'],
  }));
}

function Scrap({ story, expand }: { story: Feature; expand: () => void }) {
  const [source, setSource] = useState<'preview' | 'original' | 'failed'>('preview');
  const [x, y, w, h] = story.box;
  const url = source === 'preview' ? editionUrl(story.date) : newspaperImageUrl(story.date);
  const href = story.articleId ? frontArticleHref({ news_id: story.articleId, original_link: '' }) : null;
  return <figure className={a.sequence}>
    <div className={a.collage} style={{ '--page': `url("${editionUrl(story.date)}")` } as React.CSSProperties}>
      <header>
        <time dateTime={story.date}>{story.date.replaceAll('-', '.')}</time>
        <Link prefetch={false} href={`/timemachine/result#date=${story.date}`}>서울경제 1면 보기 <ArrowUpRight size={15} /></Link>
      </header>
      <button type="button" className={`${s.crop} ${a.paper}`} style={{ maxWidth: `${Math.max(245, 420 * w / h)}px` }}
        aria-label={story.title + ' 신문 확대'} aria-haspopup="dialog" onClick={expand}>
        <span style={{ aspectRatio: w / h }}>
          {source === 'failed' ? '원본 열기' :
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={story.caption} src={url} loading="lazy" width={1600} height={2220}
              onError={() => setSource(source === 'preview' ? 'original' : 'failed')}
              style={{ left: `${-100 * x / w}%`, top: `${-100 * y / h}%`, width: `${100 / w}%` }} />}
        </span>
        <Maximize2 size={32} aria-hidden />
      </button>
    </div>
    <figcaption>{story.caption}
      {href && <a className={s.article} href={href} target="_blank" rel="noopener noreferrer">기사 기록 <ArrowUpRight size={14} /></a>}
    </figcaption>
  </figure>;
}

const bridges: Record<string, [string, string]> = {
  'cur-ai': ['cur-baduk', '나흘 뒤, 인간의 반격'],
  'cur-baduk': ['cur-ai', '첫 대국 다음 날의 신문'],
  'cur-books': ['cur-movies', '세계 무대에 오른 한국 영화'],
  'cur-drama': ['cur-movies', '아카데미 무대의 기생충'],
  'cur-movies': ['cur-drama', '에미상 무대의 오징어 게임'],
  'cur-seollal': ['cur-chuseok', '추석의 귀성길'],
  'cur-chuseok': ['cur-seollal', '설날의 풍경'],
  'cur-seoul': ['cur-busan', '부산의 거리와 항구'],
  'cur-busan': ['cur-seoul', '서울의 물길'],
};

function Related({ story }: { story: Feature }) {
  const adjacent = episodes.filter(e => e.topic !== story.topic && e.date === story.date);
  const link = bridges[story.topic];
  const snack = snackStories.find(item => item.date === story.date);
  return <div className={s.links}>
    {story.reading && <a href={story.reading.href} target="_blank" rel="noopener noreferrer">{story.reading.label} ↗</a>}
    {adjacent.map(e => <Link key={e.title} prefetch={false}
      href={`/timemachine/topic/${e.topic}#${chapterId(e.topic, episodes.filter(other => other.topic === e.topic).indexOf(e))}`}>
      같은 신문 · {e.title} ↗</Link>)}
    {snack && <Link prefetch={false} href={`/timemachine/topic/cur-snack#${snack.id}`}>같은 신문 · {snack.title} ↗</Link>}
    {link && <Link prefetch={false} href={`/timemachine/topic/${link[0]}`}>연결된 이야기 · {link[1]} ↗</Link>}
  </div>;
}

export function TopicStories({ item, children }: { item: Curation; children: React.ReactNode }) {
  const stories = useMemo(() => storiesFor(item), [item]);
  return <SeriesReader item={item} title={item.title} anchor="stories" stories={stories}
    illustration={story => <EpisodeArt episode={story} />}
    body={(story, _, expand) => <EpisodeBody story={story} expand={expand} />}>
    {children}
  </SeriesReader>;
}

export function FeatureSections({ sections }: { sections?: FeatureSection[] }) {
  return sections?.map(({ heading, articleId, paragraphs, graphic }) => {
    const href = frontArticleHref({ news_id: articleId, original_link: '' });
    const date = articleId.split('.')[1].slice(0, 8);
    return <section key={articleId} className={s.feature}>
      <h3>{heading}</h3>
      {href && <a className={s.article} href={href} target="_blank" rel="noopener noreferrer">
        {date.slice(0, 4)}.{date.slice(4, 6)}.{date.slice(6)} 서울경제 기사 <ArrowUpRight size={14} />
      </a>}
      {paragraphs.map(text => <p key={text}>{text}</p>)}
      {graphic === 'ticket' && <AwayTicket />}
      {graphic === 'stream' && <StreamPhotos />}
    </section>;
  });
}

export function EpisodeBody({ story, expand }: { story: Feature; expand: () => void }) {
  return <>
    {story.intro.split('\n\n').map(text => <p key={text}>{text}</p>)}
    <Scrap story={story} expand={expand} />
    {story.ending.split('\n\n').map(text => <p key={text}>{text}</p>)}
    <FeatureSections sections={story.sections} />
    <Related story={story} />
  </>;
}
