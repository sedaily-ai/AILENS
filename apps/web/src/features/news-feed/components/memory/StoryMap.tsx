import { RamenShop, Drive, Ballpark } from './StoryVenues';
import { Cinema } from './Cinema';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { SeoulWalk, walks } from './SeoulWalk';
import { SeoulMap, districtStories } from './SeoulMap';
import { ArrowRight, Check, Power, X } from 'lucide-react';
import type { SeriesStory } from './SeriesReader';
import { navigateSection } from './lib/navigateSection';
import s from './dramaMap.module.css';

function subscribe(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

const places: Record<string, string> = {
  'story-1': 'screen',
  'story-2': 'frame',
  'story-3': 'video',
  'story-4': 'tea',
  'story-5': 'window',
};

export function StoryMap<T extends SeriesStory>({
  topic,
  club,
  stories,
  renderStory,
  children,
}: {
  topic: string;
  club?: string;
  stories: T[];
  renderStory: (story: T, index: number) => ReactNode;
  children: ReactNode;
}) {
  const seoul = topic === 'cur-seoul';
  const cinema = topic === 'cur-movies';
  const baseball = topic === 'cur-baseball' || !!club;
  const ramen = topic === 'cur-ramen';
  const car = topic === 'cur-car';
  const back = baseball
    ? '구장으로'
    : ramen
      ? '메뉴판으로'
      : car
        ? '도로로'
        : cinema
          ? '극장으로'
          : seoul
            ? '지도로'
            : '거실로';
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1),
    () => ''
  );
  const [root, child] = hash.split('/');
  const walk = seoul && (root === 'cheonggye' || root === 'yeouido') ? root : null;
  const index = stories.findIndex((story) => story.id === (walk ? child : hash));
  const current = stories[index];
  const [district, choose] = useState('');
  const area = walk ? walks[walk].name : district;
  const list = area ? stories.filter((story) => districtStories[area].includes(story.date)) : stories;
  const sequence = current && !list.includes(current) ? stories : list;
  const position = sequence.indexOf(current);
  const next = sequence[position + 1];
  const dialog = useRef<HTMLDialogElement>(null);
  const [visited, setVisited] = useState<string[]>([]);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!current) {
      node.close();
      return;
    }
    if (!node.open) node.showModal();
    node.scrollTop = 0;
    node.querySelector('button')?.focus({ preventScroll: true });
  }, [current]);

  function close() {
    history.replaceState(history.state, '', walk ? '#' + walk : '#stories');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  return (
    <section
      id="stories"
      className={baseball || ramen || car ? s.venue : seoul ? s.city : cinema ? s.theater : s.room}
    >
      {baseball ? (
        <Ballpark stories={stories} visited={visited} club={club} />
      ) : car ? (
        <Drive stories={stories} visited={visited} />
      ) : ramen ? (
        <RamenShop stories={stories} visited={visited} />
      ) : cinema ? (
        <Cinema stories={stories} visited={visited} />
      ) : walk ? (
        <SeoulWalk key={walk} walk={walk} stories={list} visited={visited} />
      ) : seoul ? (
        <SeoulMap district={district} choose={choose} stories={list} visited={visited} />
      ) : (
        <nav className={s.map} aria-label="거실에서 이야기 찾기">
          <div className={s.art}>
            {stories.map((story, i) => (
              <a
                key={story.id}
                className={s.pin}
                data-place={places[story.id]}
                href={'#' + story.id}
                onClick={navigateSection}
                aria-haspopup="dialog"
                aria-label={story.label + ' · ' + story.title}
              >
                <b>{visited.includes(story.id) ? <Check size={16} /> : i + 1}</b>
                <span>{story.short}</span>
              </a>
            ))}
          </div>
          <div className={s.guide}>
            <p>
              거실 곳곳의 번호를 눌러 보세요{' '}
              <small>
                열어 본 이야기 {visited.length} / {stories.length}
              </small>
            </p>
            <a href="#scene">
              <Power size={17} /> 거실 TV 켜기
            </a>
          </div>
        </nav>
      )}
      {children}
      <dialog
        className={s.reading}
        ref={dialog}
        onFocus={() => {
          if (current && !visited.includes(current.id)) setVisited([...visited, current.id]);
        }}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          close();
        }}
        aria-label={current?.title}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {current && (
          <>
            <header>
              <button onClick={close}>
                <X size={18} /> {walk ? walks[walk].name + ' 풍경으로' : back}
              </button>
              <span>
                {position + 1} / {sequence.length}
              </span>
              {next ? (
                <a onClick={navigateSection} href={'#' + (walk ? walk + '/' : '') + next.id}>
                  다음 글 <ArrowRight size={16} />
                </a>
              ) : (
                <span aria-hidden="true" />
              )}
            </header>
            <div key={hash}>{renderStory(current, index)}</div>
          </>
        )}
      </dialog>
    </section>
  );
}
