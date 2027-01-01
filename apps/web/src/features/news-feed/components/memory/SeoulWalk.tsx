import { ArrowLeft, ArrowRight, Check, MoveHorizontal } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { SeriesStory } from './SeriesReader';
import { navigateSection } from './lib/navigateSection';
import s from './seoulWalk.module.css';

export const walks = {
  cheonggye: { name: '청계천', years: '2003 — 2019', title: '모전교에서 평화시장까지' },
  yeouido: { name: '여의도', years: '2020.08.07', title: '한강이 공원을 덮은 아침' },
};
export type Walk = keyof typeof walks;

// 삽화 위의 기사 입구. 두 편은 특정 지점을 알 수 없어 시기로 구분한다.
const stops: Record<string, { name: string; x: number; y: number }> = {
  '2003-06-30': { name: '평화시장', x: 79, y: 36 },
  '2005-10-01': { name: '복원 개장', x: 28, y: 66 },
  '2006-05-17': { name: '모전교', x: 19, y: 38 },
  '2019-12-07': { name: '겨울 물길', x: 61, y: 65 },
  '2020-08-07': { name: '여의도 한강공원', x: 49, y: 63 },
};

export function SeoulWalk({
  walk,
  stories,
  visited,
}: {
  walk: Walk;
  stories: SeriesStory[];
  visited: string[];
}) {
  const scene = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const other = walk === 'cheonggye' ? 'yeouido' : 'cheonggye';
  useEffect(() => {
    scene.current?.focus({ preventScroll: true });
    scene.current?.scrollIntoView({ block: 'start' });
    const frame = viewport.current;
    if (frame) {
      const center = walk === 'yeouido' ? 0.49 : 0.235;
      frame.scrollLeft = Math.max(0, frame.scrollWidth * center - frame.clientWidth / 2);
    }
  }, [walk]);
  return (
    <nav ref={scene} tabIndex={-1} className={s.scene} aria-label={walks[walk].name + ' 이야기'}>
      <div ref={viewport} className={s.viewport}>
        <div className={s.painting} data-walk={walk}>
          {stories.map((story) => {
            const point = stops[story.date];
            return (
              <a
                key={story.id}
                className={s.stop}
                href={'#' + walk + '/' + story.id}
                onClick={navigateSection}
                style={{ left: point.x + '%', top: point.y + '%' }}
                aria-haspopup="dialog"
                aria-label={point.name + ' · ' + story.date + ' · ' + story.title}
              >
                <span>
                  {visited.includes(story.id) && <Check size={16} />} {point.name}{' '}
                  <time>{story.date.slice(0, 4)}</time>
                </span>
              </a>
            );
          })}
        </div>
      </div>
      <div className={s.toolbar}>
        <a href="#stories" onClick={navigateSection}>
          <ArrowLeft size={18} /> 서울 지도
        </a>
        <a href={'#' + other} onClick={navigateSection}>
          {walks[other].name}로 <ArrowRight size={18} />
        </a>
      </div>
      <div className={s.legend}>
        <span>
          {walks[walk].name}　/　{walks[walk].years}
        </span>
        <h1>{walks[walk].title}</h1>
        <p>
          <MoveHorizontal size={16} /> 옆으로 밀어 장소를 찾아보세요
        </p>
        <small>AI 삽화 · 실제 위치와 풍경은 다를 수 있습니다</small>
      </div>
    </nav>
  );
}
