import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Curation } from './data/curations';
import type { SeriesStory } from './SeriesReader';
import { navigateSection } from './lib/navigateSection';
import s from './topicOpening.module.css';

import type { Theme } from './data/topicThemes';

const sceneLabels: Record<string, string> = {
  baseball: '야구장 들어가기',
  drama: '거실 TV 켜기',
  christmas: '크리스마스이브 둘러보기',
};

function Preview({
  theme,
  story,
  index,
  dim,
}: {
  theme: Theme;
  story: SeriesStory;
  index: number;
  dim?: boolean;
}) {
  const { scene, tile, club } = theme;
  const year = story.date.slice(0, 4);
  const photo = scene
    ? { backgroundImage: 'url(/timemachine/' + scene + '.webp)' }
    : {
        backgroundImage: 'url(/timemachine/covers.webp)',
        backgroundSize: '408% 408%',
        backgroundPosition:
          tile === undefined
            ? ''
            : ((tile % 4) * 102 + 1) / 3.08 + '% ' + (Math.floor(tile / 4) * 102 + 1) / 3.08 + '%',
      };
  return (
    <div className={s.visual} data-dim={dim} data-scene={scene} aria-hidden="true">
      <div className={s.picture} style={photo}>
        {scene === 'living-room' && (
          <div className={s.tv}>
            <small>CH. 0{index + 1}</small>
            {story.short}
            <time>{year}</time>
          </div>
        )}
        {scene === 'ballpark' && (
          <div className={s.score}>
            <small>{club ?? 'BASEBALL'}</small>
            {year}
          </div>
        )}
      </div>
      {!scene && (
        <div className={s.imprint}>
          <span>{story.short}</span>
          <time>{story.date.replaceAll('-', '.')}</time>
        </div>
      )}
    </div>
  );
}

export function TopicOpening({
  item,
  title,
  stories,
  theme,
}: {
  theme: Theme;
  item: Curation;
  title: string;
  stories: SeriesStory[];
}) {
  const opening = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState(false);
  useEffect(() => {
    if (!theme.scene || !opening.current) return;
    const observer = new IntersectionObserver(([entry]) => setDim(!entry.isIntersecting), {
      rootMargin: '-52px 0px 0px',
    });
    observer.observe(opening.current);
    return () => observer.disconnect();
  }, [theme.scene]);
  const [index, setIndex] = useState(0);
  const list = stories;
  const selected = list[index];
  const move = (delta: number) => setIndex((index + delta + list.length) % list.length);
  return (
    <>
      {theme.scene && <Preview theme={theme} story={selected} index={index} dim={dim} />}
      <div className={s.panel} data-topic={item.id} data-scene={theme.scene}>
        {theme.scene ? (
          <div ref={opening} className={s.stage}>
            {sceneLabels[item.interest] && (
              <a href="#scene" className={s.visit}>
                {sceneLabels[item.interest]} <ArrowUpRight size={20} />
              </a>
            )}
          </div>
        ) : (
          <Preview theme={theme} story={selected} index={index} />
        )}
        <div className={s.sheet}>
          <div className={s.detail}>
            <div className={s.controls}>
              <strong>
                {theme.label} · {list.length}편
              </strong>
              {list.length > 1 && (
                <>
                  <button type="button" onClick={() => move(-1)} aria-label="이전 글 미리보기">
                    <ArrowLeft size={20} />
                  </button>
                  <span aria-live="polite">
                    {index + 1} / {list.length}
                  </span>
                  <button type="button" onClick={() => move(1)} aria-label="다음 글 미리보기">
                    <ArrowRight size={20} />
                  </button>
                </>
              )}
            </div>
            <h1>{title}</h1>
            <p>{item.blurb}</p>
            <ol>
              {list.map((story, i) => (
                <li key={story.id} data-picked={i === index}>
                  <a
                    onClick={navigateSection}
                    href={'#' + story.id}
                    aria-current={i === index ? 'true' : undefined}
                    onFocus={() => setIndex(i)}
                  >
                    <b>{stories.indexOf(story) + 1}</b>
                    <time dateTime={story.date}>{story.date.slice(0, 4)}</time>
                    <span>{story.title}</span>
                  </a>
                </li>
              ))}
            </ol>
            <div className={s.open}>
              <a href={'#' + selected.id} onClick={navigateSection}>
                {stories.indexOf(selected) + 1}화 읽기 <ArrowRight size={17} />
              </a>
              <time dateTime={selected.date}>{selected.date.replaceAll('-', '.')} 서울경제</time>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
