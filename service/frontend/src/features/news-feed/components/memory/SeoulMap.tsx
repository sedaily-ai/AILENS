import type { SeriesStory } from './SeriesReader';
import { navigateSection } from './lib/navigateSection';
import { ArrowUpRight, Check, ChevronDown, MapPin } from 'lucide-react';
import { useId } from 'react';
import gu from './data/seoul-gu.json';
import river from './data/seoul-river.json';
import { Cloud, MiniSeoul, WaterView } from './SeoulArt';
import { walks } from './SeoulWalk';
import s from './seoulMap.module.css';

// 청계천 양안의 도심 편은 함께 보여주고, 평화시장과 여의도 기사는 해당 구에서만 찾는다.
const banks = ['2005-10-01', '2006-05-17', '2019-12-07'];
const stream = ['2003-06-30', ...banks];
const island = ['2020-08-07'];
export const districtStories: Record<string, string[]> = {
  종로구: banks,
  중구: stream,
  영등포구: island,
  청계천: stream,
  여의도: island,
};
const sites = [
  { key: 'cheonggye', name: '청계천', x: 331, y: 234, line: 'M331 234 C345 119 264 56 113 76' },
  { key: 'yeouido', name: '여의도', x: 235, y: 294, line: 'M235 294 C241 366 151 417 82 445' },
] as const;
const offsets: Record<string, number[]> = {
  종로구: [-16, -41],
  영등포구: [-5, 1],
  중구: [17, 3],
  송파구: [21, 4],
  강동구: [21, -14],
  광진구: [-9, -5],
  성동구: [-4, -4],
};

export function SeoulMap({
  stories: list,
  visited,
  district,
  choose,
}: {
  stories: SeriesStory[];
  visited: string[];
  district: string;
  choose: (name: string) => void;
}) {
  const id = useId();
  const active =
    district === '종로구' || district === '중구' ? '청계천' : district === '영등포구' ? '여의도' : district;
  return (
    <nav className={s.atlas} aria-label="서울 지도에서 이야기 찾기">
      <div className={s.map}>
        <div className={s.tools}>
          <div>
            <span className={s.kicker}>서울경제　/　2003 — 2020</span>
            <h1>서울의 두 물길</h1>
          </div>
          <label>
            <MapPin size={16} />
            <select aria-label="서울 지역 선택" value={district} onChange={(e) => choose(e.target.value)}>
              <option value="">서울 전체</option>
              {Object.keys(districtStories)
                .filter((name) => name.endsWith('구'))
                .map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
            </select>
            <ChevronDown size={16} />
          </label>
        </div>
        <div className={s.canvas}>
          <svg className={s.geography} viewBox="-20 -20 640 520" role="group" aria-label="서울 자치구별 기사">
            <defs>
              <linearGradient id={id + 'land'} x2="0.32" y2="1">
                <stop stopColor="#e1edbd" />
                <stop offset="1" stopColor="#98cfb2" />
              </linearGradient>
              <linearGradient id={id + 'water'} x2=".8" y2="1">
                <stop stopColor="#68cde6" />
                <stop offset="1" stopColor="#2896bc" />
              </linearGradient>
              <pattern id={id + 'waves'} patternUnits="userSpaceOnUse" width="29" height="12">
                <path stroke="#e0ffff" strokeLinecap="round" opacity=".65" d="M4 4h9m6 6h5" />
              </pattern>
              <g id={id}>
                {gu.regions.map((r) => (
                  <path key={r.gu} d={r.d} />
                ))}
              </g>
            </defs>
            <g aria-hidden="true">
              <circle cx="530" cy="67" r="43" fill="#fff9c9" opacity=".25" />
              <circle cx="530" cy="67" r="32" fill="#fff4bb" />
              <Cloud x={9} y={139} s={1.8} />
              <Cloud x={161} y={64} s={0.94} />
              <Cloud x={485} y={104} s={1.5} />
              <Cloud x={493} y={449} s={1.6} />
              <Cloud x={-15} y={406} s={1.45} />
              <path
                d="M164 115q7-3 13 5q1-9 10-12m-41 32q6-2 10 4q2-7 9-8M511 161q8-3 14 4q1-9 10-12"
                fill="none"
                stroke="#3c6074"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>
            <g transform="translate(0 18)">
              <g transform="scale(1 .9)">
                <g pointerEvents="none" aria-hidden="true">
                  <use href={'#' + id} y="23" fill="#508a93" opacity=".19" />
                  <use href={'#' + id} y="15" fill="#538783" stroke="#538783" strokeWidth="2" />
                  <use href={'#' + id} y="9" fill="#8bbba1" stroke="#8bbba1" strokeWidth="2" />
                </g>
                {gu.regions.map(({ gu: name, d }) => {
                  const count = districtStories[name]?.length;
                  const highlighted =
                    district === '청계천'
                      ? ['중구', '종로구'].includes(name)
                      : district === '여의도'
                        ? name === '영등포구'
                        : name === district;
                  const pick = () => choose(name === district ? '' : name);
                  return (
                    <path
                      key={name}
                      d={d}
                      fill={
                        highlighted
                          ? '#065064'
                          : count
                            ? name === '영등포구'
                              ? '#19897f'
                              : '#17888b'
                            : 'url(#' + id + 'land)'
                      }
                      stroke="white"
                      strokeWidth="1.5"
                      {...(count && {
                        role: 'button',
                        tabIndex: 0,
                        'aria-pressed': name === district,
                        'aria-label': name + ' 기사 ' + count + '편',
                        onClick: pick,
                        onKeyDown: (e: React.KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            pick();
                          }
                        },
                      })}
                    />
                  );
                })}
                <path fill={'url(#' + id + 'water)'} d={river.d} fillRule="evenodd" pointerEvents="none" />
                <path fill={'url(#' + id + 'waves)'} d={river.d} fillRule="evenodd" pointerEvents="none" />
              </g>
              <g pointerEvents="none" aria-hidden="true">
                <path
                  d="M297 215Q326 219 366 212"
                  stroke="#89eaff"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                />
                <g transform="translate(266 293) rotate(-31)">
                  <path d="M-3-15V16H3V-15Z" fill="#faf6d8" stroke="#236578" />
                  <path d="M-2-14V15M2-14V15" stroke="#df693b" strokeWidth="1.5" />
                </g>
                <g transform="translate(223 273)">
                  <path fill="#d89c39" d="M-6 0L-3-30L2-32L6 0Z" />
                  <path fill="#ffe093" d="M-6 0L-3-30L0-31V0Z" />
                  <path d="M1-28L4-2" stroke="#aa623d" strokeWidth="3" strokeDasharray="1 2" />
                </g>
              </g>
              <MiniSeoul />
            </g>
            {sites.map((site) => (
              <g
                key={site.name}
                aria-hidden="true"
                pointerEvents="none"
                className={s.route}
                data-active={active === site.name}
              >
                <path d={site.line} fill="none" stroke="#fff7e5" strokeWidth="4" />
                <path
                  d={site.line}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                />
                <circle cx={site.x} cy={site.y} r="13" fill="currentColor" opacity=".26" />
                <circle cx={site.x} cy={site.y} r="7" fill="currentColor" stroke="#fff9dc" strokeWidth="3" />
              </g>
            ))}
            <g transform="translate(0 18)">
              {' '}
              {gu.regions.map(({ gu: name, label }) => {
                const [dx, dy] = offsets[name] ?? [0, 0];
                return (
                  <text
                    key={name}
                    x={label[0] + dx}
                    y={label[1] * 0.9 + dy}
                    dy=".35em"
                    aria-hidden="true"
                    data-lit={!!districtStories[name]}
                  >
                    {name.length === 2 ? name : name.slice(0, -1)}
                  </text>
                );
              })}
            </g>
          </svg>
          {sites.map((site) => (
            <a
              key={site.name}
              className={s.marker}
              data-place={site.name}
              href={'#' + site.key}
              onClick={navigateSection}
            >
              <MapPin size={17} />
              {site.name}
              <b>{districtStories[site.name].length}편</b>
            </a>
          ))}
        </div>
        <p>지명을 누르면 그곳으로 들어갑니다</p>
      </div>
      {!district ? (
        <div className={s.postcards}>
          {sites.map((site) => (
            <a key={site.key} href={'#' + site.key} onClick={navigateSection} data-walk={site.key}>
              <span>
                {site.name}　·　{walks[site.key].years}
              </span>
              <strong>
                {walks[site.key].title} <ArrowUpRight size={21} />
              </strong>
            </a>
          ))}
          <small>
            열어 본 글 {visited.length} / {list.length}　·　AI 삽화
          </small>
        </div>
      ) : (
        <div className={s.sheet}>
          <WaterView river={active === '여의도'} />
          <div className={s.heading} aria-live="polite">
            <h2>
              {district} · {list.length}편
            </h2>
            <button onClick={() => choose('')}>전체 보기</button>
          </div>
          <ol>
            {list.map((story) => (
              <li key={story.id}>
                <a href={'#' + story.id} aria-haspopup="dialog" onClick={navigateSection}>
                  <span>
                    <time dateTime={story.date}>{story.date.replaceAll('-', '.')}</time>　
                    {story.short === '한강 수위' ? '여의도 한강공원' : story.short}
                  </span>
                  <strong>{story.title}</strong>
                  {visited.includes(story.id) ? (
                    <Check aria-label="열어 본 글" size={19} />
                  ) : (
                    <ArrowUpRight size={18} />
                  )}
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
      <MapCredits />
    </nav>
  );
}

function MapCredits() {
  return (
    <small className={s.source}>
      경계 · {gu.source}　한강 ·{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        {river.source}
      </a>
    </small>
  );
}
