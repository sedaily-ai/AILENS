import { useState } from 'react';
import { ArrowRight, CarFront, Check, ChevronLeft, ChevronRight, Film, Soup } from 'lucide-react';
import type { SeriesStory } from './SeriesReader';
import { navigateSection } from './lib/navigateSection';
import s from './storyVenues.module.css';

type Props = { stories: SeriesStory[]; visited: string[] };
const labels: Record<string, string> = {
  '2010-02-03': '신라면과 안성탕면',
  '2011-11-26': '730원짜리 신라면',
  '2023-06-28': '라면과 새우깡',
  '2014-07-12': '삼양라면 첫 봉지',
  '2025-07-12': '분말 수프 한 봉지',
};
const stops: Record<string, string> = {
  '2009-03-25': '티구안',
  '2010-02-03': 'GM대우',
  '2011-04-07': '충전 시연',
  '2021-02-24': '아이오닉 5',
  '2023-05-20': '포니 쿠페',
};

export function RamenShop({ stories, visited }: Props) {
  return (
    <nav className={s.shop} aria-label="분식집 메뉴판">
      <div className={s.board}>
        <header>
          <Soup size={30} />
          <h1>그때 그 라면</h1>
          <Soup size={30} />
        </header>
        <ol>
          {stories.map((story) => (
            <li key={story.id}>
              <a href={'#' + story.id} onClick={navigateSection} aria-haspopup="dialog">
                <strong>{labels[story.date] ?? story.short}</strong>
                <i />
                <time>{story.date.slice(0, 4)}년</time>
                {visited.includes(story.id) ? (
                  <Check size={18} aria-label="열어 본 글" />
                ) : (
                  <ArrowRight size={18} />
                )}
                <span>{story.title}</span>
              </a>
            </li>
          ))}
        </ol>
        <small>
          열어 본 글　{visited.length} / {stories.length}
        </small>
      </div>
    </nav>
  );
}

export function Drive({ stories, visited }: Props) {
  const [index, select] = useState(0);
  const story = stories[index];
  return (
    <nav className={s.drive} aria-label="자동차 연도별 이야기">
      <div className={s.sign} aria-live="polite">
        <time>{story.date.replaceAll('-', '.')}　서울경제</time>
        <a href={'#' + story.id} onClick={navigateSection} aria-haspopup="dialog">
          <h1>{stops[story.date] ?? story.short}</h1>
          <span>{story.title}</span>
          <b>
            글 읽기 <ArrowRight size={18} />
          </b>
        </a>
      </div>
      <div className={s.route}>
        <button aria-label="이전 연도" disabled={!index} onClick={() => select(index - 1)}>
          <ChevronLeft />
        </button>
        <ol>
          {stories.map((entry, i) => (
            <li key={entry.id}>
              <a
                href={'#' + entry.id}
                onClick={(e) => {
                  select(i);
                  navigateSection(e);
                }}
                onMouseEnter={() => select(i)}
                onFocus={() => select(i)}
                data-active={index === i}
                aria-haspopup="dialog"
              >
                <time>{entry.date.slice(0, 4)}</time>
                <b>{visited.includes(entry.id) ? <Check size={16} aria-label="열어 본 글" /> : null}</b>
                <span>{stops[entry.date] ?? entry.short}</span>
              </a>
            </li>
          ))}
        </ol>
        <button
          aria-label="다음 연도"
          disabled={index === stories.length - 1}
          onClick={() => select(index + 1)}
        >
          <ChevronRight />
        </button>
        <small>
          <CarFront size={17} /> 열어 본 글　{visited.length} / {stories.length}
        </small>
      </div>
    </nav>
  );
}

export function Ballpark({ stories, visited, club }: Props & { club?: string }) {
  const [index, select] = useState(0);
  const story = stories[index];
  return (
    <nav className={s.park} aria-label="야구장 이야기">
      <div className={s.field}>
        <div className={s.score}>
          <b>{club ?? 'BASEBALL'}</b>
          <time>{story.date.slice(0, 4)}</time>
        </div>
        {stories.map((entry, i) => (
          <a
            key={entry.id}
            href={'#' + entry.id}
            onClick={(e) => {
              select(i);
              navigateSection(e);
            }}
            onMouseEnter={() => select(i)}
            onFocus={() => select(i)}
            className={s.pin}
            data-active={i === index}
            data-base={i}
            aria-haspopup="dialog"
            aria-label={entry.label + ' · ' + entry.title}
          >
            <b>{visited.includes(entry.id) ? <Check size={15} aria-label="열어 본 글" /> : i + 1}</b>
            <span>{entry.short}</span>
          </a>
        ))}
      </div>
      <div className={s.dugout}>
        <a href={'#' + story.id} onClick={navigateSection} aria-haspopup="dialog">
          <time>{story.date.replaceAll('-', '.')}</time>
          <strong>
            {story.title} <ArrowRight size={17} />
          </strong>
        </a>
        <div>
          <small>
            열어 본 글　{visited.length} / {stories.length}
          </small>
          <a href="#scene">
            <Film size={16} /> 지면 전광판
          </a>
        </div>
      </div>
    </nav>
  );
}
