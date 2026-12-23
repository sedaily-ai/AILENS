import { useState } from 'react';
import { ArrowRight, Check, Film } from 'lucide-react';
import type { SeriesStory } from './SeriesReader';
import { navigateSection } from './lib/navigateSection';
import s from './cinema.module.css';

export function Cinema({ stories, visited }: { stories: SeriesStory[]; visited: string[] }) {
  const [selected, select] = useState(0);
  const story = stories[selected];
  return (
    <nav className={s.cinema} aria-label="서울경제 극장">
      <div className={s.hall}>
        <a className={s.screen} href={'#' + story.id} onClick={navigateSection} aria-haspopup="dialog">
          <time dateTime={story.date}>서울경제　{story.date.replaceAll('-', '.')}</time>
          <h1>{story.short}</h1>
          <span>{story.title}</span>
          <b>
            글 읽기 <ArrowRight size={16} />
          </b>
        </a>
      </div>
      <div className={s.box}>
        <div className={s.guide}>
          <strong>상영표</strong>
          <small>
            열어 본 글 {visited.length} / {stories.length}
          </small>
          <a href="#scene">
            <Film size={16} /> 신문 1면 연속 상영
          </a>
        </div>
        <ol>
          {stories.map((entry, i) => (
            <li key={entry.id}>
              <a
                href={'#' + entry.id}
                aria-haspopup="dialog"
                data-selected={selected === i}
                onMouseEnter={() => select(i)}
                onFocus={() => select(i)}
                onClick={(e) => {
                  select(i);
                  navigateSection(e);
                }}
              >
                <span>
                  {visited.includes(entry.id) ? <Check size={18} aria-label="열어 본 글" /> : '0' + (i + 1)}
                </span>
                <strong>{entry.short}</strong>
                <time dateTime={entry.date}>{entry.date.slice(0, 4)}</time>
                <div>{entry.title}</div>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
