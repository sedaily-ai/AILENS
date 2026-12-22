import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { navigateSection } from './lib/navigateSection';
import { ArrowUpRight, ArrowDown, List, Newspaper, X } from 'lucide-react';
import { newspaperImageUrl } from '../birthday/lib/newspaperUrls';
import { editionUrl } from './lib/editionUrl';
import { SaveEdition } from './SaveEdition';
import { CurationArt } from './CurationArt';
import type { Curation } from './data/curations';
import s from './seriesReader.module.css';

export type SeriesStory = {
  id: string;
  title: string;
  date: string;
  caption: string;
  short: string;
  label: string;
  tone?: string;
  crop: [number, number, number, number];
};

function Chapter({ story, children }: { story: SeriesStory; children: (expand: () => void) => React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const expand = () => setOpened(true);
  useEffect(() => {
    if (opened) dialog.current?.showModal();
  }, [opened]);
  const { date, caption, crop: [x, y, width, height] } = story;
  return <>
    <button type="button" className={s.source} aria-haspopup="dialog" onClick={expand}>
      <Newspaper size={17} />
      <time dateTime={date}>{date.replaceAll('-', '.')} 서울경제 1면</time>
      <strong>신문 보기 <ArrowUpRight size={15} /></strong>
    </button>
    <dialog ref={dialog} onClose={() => setOpened(false)} className={s.viewer} aria-label={date + ' 서울경제 1면'}>
      <header>
        <strong>{date.replaceAll('-', '.')} 서울경제 1면</strong>
        <button type="button" aria-label="신문 닫기" onClick={() => dialog.current?.close()}><X size={21} /></button>
      </header>
      <div className={s.clipping} style={{ aspectRatio: width / height, maxWidth: `min(100%, ${85 * width / height}dvh)`, marginInline: 'auto' }}>
        {/* 440px 너비로 환산한 1면 좌표 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {opened && <img alt={caption} src={editionUrl(date)}
          onError={event => {
            const img = event.currentTarget;
            if (img.getAttribute('src') !== newspaperImageUrl(date)) img.src = newspaperImageUrl(date);
            else if (img.parentElement) img.parentElement.hidden = true;
          }}
          style={{ width: `${44000 / width}%`, left: `${-100 * x / width}%`, top: `${-100 * y / height}%` }} />}
      </div>
      <footer>
        <span>{caption}</span>
        <Link href={`/timemachine/result#date=${date}`} prefetch={false}>1면 전체 보기 <ArrowUpRight size={16} /></Link>
      </footer>
    </dialog>
    {children(expand)}
  </>;
}

export function SeriesReader<T extends SeriesStory>({ item, title, anchor, stories, illustration, body, children }: {
  title: string;
  item: Curation;
  anchor: string;
  stories: T[];
  illustration: (story: T, i: number) => React.ReactNode;
  body: (story: T, i: number, expand: () => void) => React.ReactNode;
  children: React.ReactNode;
}) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const articles = stories.map(story => document.getElementById(story.id));
    const update = () => {
      let index = 0;
      articles.forEach((article, i) => {
        if (article && article.getBoundingClientRect().top <= 160) index = i;
      });
      setCurrent(index);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [stories]);

  if (!stories.length) return null;
  return <section id={anchor} className={s.stories}>
    <nav className={s.contents} aria-label="시리즈 목차">
      <div className={s.heading}>
        <div className={s.bookArt} aria-hidden="true">
          <CurationArt interest={item.interest} label="" mark="" />
        </div>
        <div>
          <span>서울경제 시리즈　·　총 {stories.length}편</span>
          <h1>{title}</h1>
        </div>
      </div>
      <p className={s.deck}>{item.blurb}</p>
      <ol>
        {stories.map(({ id, title, short, label }, i) => <li key={id} data-kind={stories[i].tone ?? id}>
          <a onClick={navigateSection} href={`#${id}`} aria-current={current === i ? 'location' : undefined}>
            <span className={s.thumb}>{illustration(stories[i], i)}</span>
            <span><small>{i + 1}화　{label.split(' · ').at(-1)} · {short}</small>{title}</span>
          </a>
        </li>)}
      </ol>
      {children}
    </nav>
    <div className={s.reader}>
      <nav aria-label="시리즈 이동" className={s.menu}>
        <a onClick={navigateSection} href={`#${anchor}`}><List size={17} /> 목차</a>
        <span>{current + 1} / {stories.length}　{stories[current].short}</span>
        <a onClick={navigateSection} href={stories[current + 1] ? `#${stories[current + 1].id}` : `#${anchor}`}>{stories[current + 1] ? '다음 글' : '처음으로'}{stories[current + 1] && <ArrowDown size={14} />}</a>
      </nav>
      {stories.map((story, i) =>
        <article key={story.id} id={story.id} tabIndex={-1} data-kind={story.tone ?? story.id}>
          <header className={s.cover}>
            <div><span>{i + 1}화　{story.label}</span><h2>{story.title}</h2></div>
            {illustration(story, i)}
          </header>
          <div className={s.body}>
            <Chapter story={story}>{expand => body(story, i, expand)}</Chapter>
            <SaveEdition date={story.date} />
            {stories[i + 1] ? <a onClick={navigateSection} href={`#${stories[i + 1].id}`} className={s.next} data-kind={stories[i + 1].tone ?? stories[i + 1].id}>
              <span className={s.thumb}>{illustration(stories[i + 1], i + 1)}</span>
              <span><small>다음 글 · {i + 2}화</small>{stories[i + 1].title}</span>
              <ArrowDown size={18} />
            </a> : <a onClick={navigateSection} className={s.next} href="#museum"><Newspaper size={18} />기사 속 신문 모아 보기 <ArrowDown size={18} /></a>}
          </div>
        </article>
      )}
    </div>
  </section>;
}
