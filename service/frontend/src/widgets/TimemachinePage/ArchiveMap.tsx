'use client';

import dynamic from 'next/dynamic';
import { STREET_SPOTS, type StreetSpotId } from '@/features/news-feed/components/memory/street/streetModel';
import { stampSpot, useStreetStamps } from '@/features/news-feed/components/memory/street/streetStore';
import { useEffect, useRef, useState, useMemo } from 'react';
import { loadDayArticles, type ArticlesState } from '@/features/news-feed/components/memory/lib/dayArticles';
import s from './ArchiveMap.module.css';

const SeoulView = dynamic(() => import('./SeoulView').then((m) => m.SeoulView), {
  ssr: false,
  loading: () => <div className={s.map}>서울 모형을 펼치는 중…</div>,
});
const StreetScene = dynamic(
  () => import('@/features/news-feed/components/memory/street/StreetScene').then((m) => m.StreetScene),
  { ssr: false, loading: () => <div>거리로 이동 중…</div> },
);
const Jamsil = dynamic(() => import('./Jamsil').then((m) => m.Jamsil), {
  ssr: false,
  loading: () => <p role="status">잠실로 이동합니다…</p>,
});
const souvenirs = [
  {
    name: '시청 앞',
    sign: '시청 앞 광장',
    headline: '대한민국 첫 승을 축하합니다',
    time: '아침',
    voice: '어제 응원하다 목이 다 쉬었어요. 오늘 신문은 한 부 더 사서 보관하려고요.',
    topic: /월드컵|붉은악마|폴란드전/i,
    date: '2002-06-05',
    x: 21,
    y: 38,
    title: '붉은 물결로 뒤덮인 광장',
    story: '월드컵 첫 승을 거둔 이튿날 아침입니다. 목이 쉬도록 응원한 밤을 기억하시나요?',
    snack: '새우깡',
    color: '#bc4025',
  },
  {
    name: '명동',
    sign: 'KT SHOW',
    headline: 'iPhone 3GS   11.28 출시',
    time: '16:00',
    voice: '친구가 잠실에서 개통하고 온대요. 손가락으로 화면을 밀면 사진이 넘어간다던데요.',
    topic: /아이폰|iPhone|3GS/i,
    date: '2009-11-28',
    x: 44,
    y: 47,
    title: '손안에 들어온 인터넷',
    story: '아이폰 3GS가 국내에 출시된 날. 명동의 휴대폰 가게 앞에서 새 전화기를 기다리던 풍경을 재현했습니다.',
    snack: '초코파이',
    color: '#9d2323',
  },
  {
    name: '여의도',
    sign: '한강증권',
    headline: '여의도 증권가 · 시황 안내',
    time: '아침',
    voice: '출근길에 신문부터 샀어요. 객장 전광판 옆에 늘 앉던 자리가 있거든요.',
    topic: /외환위기|IMF|증시|주식/i,
    date: '1997-12-04',
    x: 18,
    y: 79,
    title: '증권가의 아침',
    story: '외환위기 한가운데, 여의도 객장의 전광판 앞에 서 봅니다. 그해 겨울 신문에는 어떤 소식이 실렸을까요?',
    snack: '건빵',
    color: '#27674c',
  },
  {
    name: '잠실',
    sign: '잠실 야구장',
    headline: '야구장 가는 길',
    time: '오후',
    voice: '라디오에 이어폰을 꽂고 친구랑 한 짝씩 나눠 끼웠어요. 두 손은 응원하느라 바빴죠.',
    topic: /월드컵|그리스전|프로야구/i,
    date: '2010-06-14',
    x: 86,
    y: 76,
    title: '야구장 옆, 여름의 함성',
    story: '남아공 월드컵이 열리던 여름입니다. 경기장 앞에서 라디오를 귀에 대고 스포츠 소식을 듣던 때로 돌아가 봅니다.',
    snack: '오예스',
    color: '#243e79',
  },
];
const launch = {
  ...souvenirs[1],
  name: '잠실',
  sign: '잠실실내체육관',
  headline: 'SHOW  iPhone 페스티벌',
  time: '14:00',
  title: '아이폰 개통 행사가 시작되다',
  story:
    '2009년 11월 28일 오후 2시, 서울 잠실실내체육관에서 KT의 아이폰 개통 행사가 시작됐습니다. 전날부터 줄을 선 예약자도 있었습니다.',
  voice: '번호표를 몇 번이나 꺼내 봤는지 몰라요. 이제 곧 제 차례예요.',
};
const events = [
  {
    ...souvenirs[1],
    name: '서울역',
    sign: '서울역',
    headline: '열차 운행 안내',
    time: '낮',
    title: '철도 파업 사흘째',
    topic: /철도노조|철도.{0,6}파업|열차.{0,6}운행/,
    voice: '평소 타던 열차가 있는지 전광판부터 확인했어요. 약속 시간에 늦을까 봐요.',
    story:
      '토요일 낮 서울역. 철도노조 파업이 사흘째 이어지면서 일부 새마을호와 무궁화호 운행이 중단됐습니다. 출발 안내판 앞에서 주말 여행객들의 발길이 멈춥니다.',
    source: 'SBS',
    href: 'https://news.sbs.co.kr/news/endPage.do?news_id=N1000677434',
    tag: '당시 보도',
    point: [-16, 2, -6],
  },
  {
    ...launch,
    title: '아이폰 첫 개통',
    source: '연합뉴스',
    href: 'https://www.yna.co.kr/amp/view/AKR20091128056200017',
    tag: '당시 보도',
    point: [21, 2, 14],
  },
  {
    ...souvenirs[1],
    name: '여의도',
    sign: '산업은행 앞',
    headline: '한국노총 서울지역본부',
    time: '오후',
    title: '총파업 결의대회',
    topic: /한국노총|복수노조|노조전임자/,
    voice: '길 건너편까지 구호가 들렸어요. 버스를 기다리던 사람들도 고개를 돌렸죠.',
    story:
      '여의도 산업은행 앞에 한국노총 서울지역본부 조합원 등 경찰 추산 1,500명이 모였습니다. 노조 전임자 임금과 복수노조 관련 정부 방침에 반대하는 집회였습니다.',
    source: '연합뉴스',
    href: 'https://www.yna.co.kr/view/AKR20091128053800004',
    tag: '당시 보도',
    point: [-22, 4, 19],
  },
  { ...souvenirs[1], tag: '창작 재현', point: [0, 2, -15], source: '', href: '' },
  {
    ...souvenirs[1],
    name: '올림픽공원',
    sign: '올림픽홀',
    headline: '컴패션밴드 자선 공연',
    time: '18:00',
    title: '자선 공연 예정',
    topic: /컴패션밴드/,
    voice: '표를 접어 지갑에 넣어 뒀어요. 공연이 끝나도 오늘을 기억하고 싶어서요.',
    story:
      '이날 신문에는 오후 6시 올림픽홀에서 컴패션밴드가 공연한다는 소식이 실렸습니다. 공연 전 관객들이 모이는 풍경을 상상해 보세요.',
    source: '조선일보',
    href: 'https://www.chosun.com/site/data/html_dir/2009/11/28/2009112800036.html',
    tag: '공연 예고',
    point: [34, 2, 12],
  },
];
const chapters = [
  events,
  ...[0, 2, 3].map((i) => [
    {
      ...souvenirs[i],
      point: [[-23, 3, -21], [], [-22, 5, 19], [24, 2, 13]][i],
      tag: '창작 재현',
      source: '',
      href: '',
    },
  ]),
];
const dayLabels = ['아이폰 출시', '월드컵 첫 승 이튿날', '외환위기', '월드컵의 여름'];
const storage = 'sedaily-memory-snacks-v1';

function Packet({ stop }: { stop: (typeof souvenirs)[number] }) {
  return (
    <span className={s.packet} style={{ backgroundColor: stop.color }}>
      {stop.snack}
      <i />
    </span>
  );
}

export function ArchiveMap() {
  const [index, setIndex] = useState(1);
  const [book, setBook] = useState<string[]>([]);
  const [articles, setArticles] = useState<ArticlesState>({ status: 'loading' });
  const [opened, setOpened] = useState('');
  const [temporary, setTemporary] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [walking, setWalking] = useState(false);
  const [chapter, setChapter] = useState(0);
  const places = chapters[chapter];
  const [spot, setSpot] = useState<StreetSpotId | null>(null);
  const [memory, setMemory] = useState('');
  const stop = places[index];
  const isLaunch = stop === events[1];
  const [outside, setOutside] = useState(false);
  const indoor = isLaunch && !outside;
  function switchVenue() {
    setMemory('');
    setSpot(null);
    setOutside(!outside);
  }
  const stampKey = stop.name === '명동' ? stop.date : stop.date + '-' + stop.name;
  const stamps = useStreetStamps(stampKey);
  const sceneSpots = useMemo(
    () => STREET_SPOTS.map((item) => (item.id === 'line' ? { ...item, label: stop.sign } : item)),
    [stop],
  );
  function choose(day: number, i: number) {
    if (day !== chapter || i !== index) setArticles({ status: 'loading' });
    setOutside(false);
    setChapter(day);
    setIndex(i);
    setOpened('');
    setSpot(null);
    setMemory('');
  }
  function enter(i: number) {
    choose(chapter, i);
    setWalking(true);
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  const next = (index + 1) % places.length;
  const source = stop.href ? (
    <a className={s.source} href={stop.href} target="_blank" rel="noreferrer">
      {stop.source} · {stop.tag} ↗
    </a>
  ) : null;
  const photo = isLaunch ? (
    <a
      className={s.source}
      href={
        indoor ? 'https://www.koreatimes.co.kr/www/tech/2024/12/129_380047.html' : 'https://www.etnews.com/201209110631'
      }
      target="_blank"
      rel="noreferrer"
    >
      보도 사진 보기 ↗
    </a>
  ) : null;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const dates = JSON.parse(localStorage.getItem(storage) ?? '[]');
        if (Array.isArray(dates)) setBook(souvenirs.map((item) => item.date).filter((date) => dates.includes(date)));
      } catch {
        setTemporary(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    let live = true;
    loadDayArticles(stop.date, { place: stop.name, topic: stop.topic })
      .then((result) => {
        if (live) setArticles(result);
      })
      .catch(() => {
        if (live) setArticles({ status: 'error' });
      });
    return () => {
      live = false;
    };
  }, [stop]);
  function visit(i: number) {
    choose([1, 0, 2, 3][i], i === 1 ? 1 : 0);
    panel.current?.scrollIntoView({ block: 'nearest' });
  }
  function collect() {
    const next = [...book, stop.date];
    setBook(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      setTemporary(true);
    }
  }
  return (
    <section className={s.archive} aria-label="서울경제 추억 지도">
      <header>
        <div>
          <small>서울경제　│　타임머신 특별판</small>
          <h1>
            {stop.date.replaceAll('-', '.')} <span>서울</span>
          </h1>
        </div>
        <label className={s.dates}>
          다른 날 보기
          <select
            aria-label="날짜 선택"
            value={chapter}
            onChange={(e) => {
              const day = Number(e.target.value);
              choose(day, day === 0 ? 1 : 0);
            }}
          >
            {chapters.map((day, i) => (
              <option key={day[0].date} value={i}>
                {day[0].date} · {dayLabels[i]}
              </option>
            ))}
          </select>
        </label>
      </header>
      <p className={s.intro}>
        {chapter === 0
          ? '잠실에서 첫 아이폰이 개통된 토요일, 서울의 다른 곳에서는 무슨 일이 있었을까요?'
          : '이날 서울의 거리를 상상해 만든 장면입니다.'}{' '}
        지도에서 시간표가 붙은 장소를 누르면 현장으로 들어갑니다.
      </p>
      <button className={s.enterNow} onClick={() => enter(index)}>
        {stop.time}　{stop.name} · {stop.title}　{isLaunch ? '행사장 입장' : '현장 들어가기'} →
      </button>
      <SeoulView key={chapter} paused={walking} places={places} active={index} enter={enter} />
      <div className={s.route} aria-label="이날 서울의 현장">
        {places.map((item, i) => (
          <button key={item.name} aria-pressed={i === index} onClick={() => enter(i)}>
            <small>
              {item.time} · {item.tag}
            </small>
            <b>{item.name}</b>
            {item.title}
          </button>
        ))}
      </div>
      <dialog
        aria-label={stop.name + ' ' + stop.title + ' 재현'}
        className={s.world}
        ref={dialog}
        onClose={() => setWalking(false)}
      >
        {walking && indoor && (
          <Jamsil close={() => dialog.current?.close()} outside={switchVenue} next={() => enter(next)} />
        )}
        {walking && !indoor && (
          <>
            <StreetScene
              spots={sceneSpots}
              district={stop}
              collected={stamps}
              activeId={spot}
              onMemory={(text) => {
                setSpot(null);
                setMemory(text);
              }}
              onSelectSpot={(id) => {
                setMemory('');
                setSpot(id === 'iphone' ? 'line' : id === 'newsstand' ? 'kiosk' : 'postbox');
              }}
              onLeaveSpot={() => setSpot(null)}
            />
            <div className={s.hud}>
              <button onClick={() => dialog.current?.close()}>← 지도</button>
              <strong>
                {stop.name}　{stop.date.replaceAll('-', '.')}　{stop.time} · {stop.tag}
              </strong>
              {places.length > 1 && <button onClick={() => enter(next)}>{places[next].name} →</button>}
            </div>
            {isLaunch && (
              <button className={s.venue} onClick={switchVenue}>
                행사장 입장 →
              </button>
            )}
            <div className={s.caption} aria-live="polite">
              {memory ? (
                <>
                  <b>골목의 기억 · 창작 장면</b>
                  <p>{memory}</p>
                  <button onClick={() => setMemory('')}>닫기</button>
                </>
              ) : spot ? (
                <>
                  <b>{spot === 'postbox' ? '우체통 옆에서 · 창작 독백' : stop.title}</b>
                  {spot === 'kiosk' ? (
                    <>
                      <p>
                        {stop.story} {source} {photo}
                      </p>
                      <details>
                        <summary>
                          서울경제 다른 지면 기사 · {(articles.status === 'ok' && articles.substitutedFor) || stop.date}
                        </summary>
                        {articles.status === 'ok' ? (
                          articles.articles.map((a) => (
                            <details key={a.id}>
                              <summary>{a.title}</summary>
                              <p>
                                {a.excerpt}{' '}
                                {a.href && (
                                  <a href={a.href} target="_blank" rel="noreferrer">
                                    원문 ↗
                                  </a>
                                )}
                              </p>
                            </details>
                          ))
                        ) : (
                          <p>
                            {articles.status === 'loading' ? '신문을 펼치는 중…' : '이날 기사를 불러올 수 없습니다.'}
                          </p>
                        )}
                      </details>
                    </>
                  ) : (
                    <p>
                      {spot === 'line' ? stop.story : stop.voice} {spot === 'line' && source} {spot === 'line' && photo}
                    </p>
                  )}
                  <button onClick={() => stampSpot(stampKey, spot)} disabled={stamps.includes(spot)}>
                    {stamps.includes(spot) ? '현장 스탬프 ✓' : '스탬프 찍기'}
                  </button>
                  <button onClick={() => setSpot(null)}>닫기</button>
                </>
              ) : (
                <>
                  <b>{stop.title}</b>　{source} {photo}
                  <p>{stop.story}</p>
                  <span>행인과 골목은 창작 재현입니다. 가판대에서 그날의 서울경제를 읽어 보세요.</span>
                  <span>WASD 이동 · 드래그 회전 · 터치는 왼쪽 이동, 오른쪽 회전</span>
                </>
              )}
            </div>
          </>
        )}
      </dialog>
      <section className={s.panel} ref={panel} aria-live="polite">
        <article>
          <small>
            {stop.date.replaceAll('-', '.')}　/　{stop.name}
          </small>
          <h2>
            {stop.time}　{stop.title}
          </h2>
          <p>{stop.story}</p>
          {source} {photo}
          <button className={s.walk} onClick={() => enter(index)}>
            {stop.name} 현장 들어가기 →
          </button>
        </article>
        <div className={s.news}>
          <h3>
            서울경제{' '}
            <span>
              {articles.status === 'ok' && articles.substitutedFor
                ? articles.substitutedFor + ' 대체 지면'
                : '같은 날 지면 · 현장과 다른 기사도 포함'}
            </span>
          </h3>
          {articles.status === 'ok' ? (
            <details className={s.otherNews} open={!isLaunch}>
              <summary>이날의 다른 기사 {articles.articles.length}건 펼쳐보기</summary>
              {articles.articles.map((a) => (
                <div key={a.id}>
                  <button onClick={() => setOpened(opened === a.id ? '' : a.id)} aria-expanded={opened === a.id}>
                    {(a.title + ' ' + a.excerpt).includes(stop.name) && <small>{stop.name} 언급　</small>}
                    {a.title} <span>{opened === a.id ? '−' : '＋'}</span>
                  </button>
                  {opened === a.id && (
                    <p>
                      {a.excerpt}{' '}
                      {a.href && (
                        <a href={a.href} target="_blank" rel="noreferrer">
                          원문 보기 ↗
                        </a>
                      )}
                    </p>
                  )}
                </div>
              ))}
            </details>
          ) : (
            <p>
              {articles.status === 'loading'
                ? '신문을 펼치는 중입니다…'
                : articles.status === 'empty'
                  ? '이 날짜의 보관 기사가 없습니다.'
                  : '보관 기사를 불러오지 못했습니다.'}
            </p>
          )}
        </div>
      </section>
      <aside className={s.shelf}>
        <div>
          <small>기업 협업 시안</small>
          <h3>추억의 매점　{book.length} / 4</h3>
          <p>{temporary ? '이번 방문 동안만 보관됩니다.' : '이 브라우저에 모으는 디지털 과자 봉지예요.'}</p>
        </div>
        <div className={s.packets}>
          {souvenirs.map((item, i) => (
            <button
              key={item.date}
              onClick={() => visit(i)}
              aria-label={item.name + ' ' + item.snack + (book.includes(item.date) ? ' 수집 완료' : ' 미수집')}
              data-owned={book.includes(item.date)}
            >
              <Packet stop={item} />
            </button>
          ))}
        </div>
        <button className={s.draw} disabled={book.includes(stop.date)} onClick={collect}>
          {stop.snack} {book.includes(stop.date) ? '수집 완료 ✓' : '뽑기'}
        </button>
      </aside>
    </section>
  );
}
