'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, Mail, MapPin, Newspaper, Smartphone, Stamp } from 'lucide-react';
import { loadDayArticles, type ArticlesState } from './lib/dayArticles';
import { ArchiveIssue } from './ArchiveIssue';
import { newspaperPreviewUrl } from '../birthday/lib/birthdayNewspaper';
import s from './StreetPost.module.css';

const day = '2009-11-28';
const key = 'lens:street:2009-11-28:myeongdong';
const places = [
  {
    name: '대리점 앞 긴 줄',
    icon: Smartphone,
    x: 21,
    y: 54,
    title: '밤새 기다린 새 전화기',
    text: '아이폰 3GS가 국내에 출시된 날, 공식 개통 행사는 잠실실내체육관에서 열렸습니다. 명동 매장 앞의 줄은 그날의 분위기를 상상해 그렸습니다.',
  },
  {
    name: '서울경제 가판대',
    icon: Newspaper,
    x: 69,
    y: 40,
    title: '그날 아침, 신문을 펼치면',
    text: '가판대에 걸린 서울경제 1면에는 어떤 소식이 실렸을까요?',
  },
  {
    name: '추억 우체통',
    icon: Mail,
    x: 50,
    y: 75,
    title: '2009년의 나에게 보내는 엽서',
    text: '그 시절의 나에게 한마디를 남겨보세요.',
  },
];
let memory = '';
function read() {
  try {
    return localStorage.getItem(key) ?? memory;
  } catch {
    return memory;
  }
}
function subscribe(fn: () => void) {
  window.addEventListener('storage', fn);
  window.addEventListener(key, fn);
  return () => {
    window.removeEventListener('storage', fn);
    window.removeEventListener(key, fn);
  };
}
function write(value: string) {
  memory = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 현재 탭에서는 계속 수집할 수 있다. */
  }
  window.dispatchEvent(new Event(key));
}

export function useStreetStamps() {
  const value = useSyncExternalStore(subscribe, read, () => '');
  return places.map((_,i)=>String(i)).filter(id=>value.includes(id)).join('');
}

export function StreetAlbum({ stamps }: { stamps: string }) {
  return <section className={s.passport}>
    <h2>2009.11.28　명동</h2>
    <div>{places.map(({icon: Icon, name}, i) => {
      const done = stamps.includes(String(i));
      return <span key={name} data-stamped={done}><Icon size={24}/>{name}<small>{done ? '수집 완료' : '미수집'}</small></span>;
    })}</div>
    <StreetPost date="" articles={{status:'loading'}}/>
  </section>;
}

export function StreetPost({ date, articles }: { date: string; articles: ArticlesState }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stand = useRef<HTMLDialogElement>(null);
  const [reading, setReading] = useState(false);
  function openStand() {
    setActive(1);
    setReading(true);
    stand.current?.showModal();
    stand.current?.scrollTo(0, 0);
  }
  const [active, setActive] = useState(1);
  const [opened, setOpened] = useState(false);
  const [paper, setPaper] = useState<ArticlesState>({ status: 'loading' });
  const [letter, setLetter] = useState('');
  const [stored, setStored] = useState('');
  const [notice, setNotice] = useState('');
  const stamps = useStreetStamps();
  const collected = stamps.length;
  const backLabel = date ? '내 1면으로' : '수집함으로';
  const spot = places[active];
  const done = stamps.includes(String(active));
  const news = date === day ? articles : paper;
  useEffect(() => {
    if (!opened || date === day) return;
    let live = true;
    void loadDayArticles(day).then((result) => {
      if (live) setPaper(result);
    });
    return () => {
      live = false;
    };
  }, [opened, date]);
  function enter() {
    if (!opened) {
      try {
        const note = localStorage.getItem(key + ':note') ?? '';
        setLetter(note);
        setStored(note);
      } catch {}
      setOpened(true);
    }
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function saveNote() {
    try {
      localStorage.setItem(key + ':note', letter);
      setStored(letter);
      setNotice(letter ? '이 브라우저에만 저장했어요.' : '엽서를 지웠어요.');
    } catch {
      setNotice('이 브라우저에는 저장하지 못했어요.');
    }
  }
  const seal = (
    <div className={s.seal}>
      <button type="button" disabled={done} onClick={() => write(read() + active)}>
        <Stamp size={24} />
        현장 스탬프
        <br />
        {done ? '완료 ✓' : '찍기'}
      </button>
      {done && (
        <button
          type="button"
          onClick={() => {
            stand.current?.close();
            if (collected === 3) dialog.current?.close();
            else setActive(places.findIndex((_, i) => !stamps.includes(String(i))));
          }}
        >
          {collected === 3 ? backLabel : '다음 장소 →'}
        </button>
      )}
    </div>
  );
  return (
    <>
      <button type="button" className={s.entry} onClick={enter}>
        <MapPin size={19} />
        <span>2009.11.28　명동</span>
        <b>그날의 거리로 들어가기</b>
        <strong>{collected === 3 ? '명동 답사 완료' : collected + ' / 3'}</strong>
        <ArrowRight size={18} />
      </button>
      <dialog ref={dialog} className={s.scene} aria-label="2009년 11월 28일 명동 그날의 거리">
        {opened && (
          <div className={s.frame}>
            <header>
              <button type="button" onClick={() => dialog.current?.close()}>
                <ArrowLeft size={19} />{backLabel}
              </button>
              <h2>2009.11.28 그날의 거리</h2>
              <span aria-live="polite">
                현장 스탬프 <b>{collected}</b> / 3
              </span>
            </header>
            <div className={s.map}>
              {places.map(({ name, icon: Icon, x, y }, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={i === active}
                  className={s.pin}
                  style={{ left: x + '%', top: y + '%' }}
                  onClick={() => (i === 1 ? openStand() : setActive(i))}
                  aria-haspopup={i === 1 ? 'dialog' : undefined}
                >
                  <span>
                    <Icon size={16} />
                    {name}
                    {stamps.includes(String(i)) ? ' ✓' : ''}
                  </span>
                  <MapPin fill="currentColor" stroke="ivory" strokeWidth={1.6} />
                </button>
              ))}
              <small>명동 · AI 재현 삽화</small>
            </div>
            <section className={s.card}>
              <div className={s.print} style={{ backgroundPosition: spot.x + '% ' + spot.y + '%' }} />
              <div className={s.story} aria-live="polite">
                <h3>
                  <spot.icon size={19} /> {spot.name}
                </h3>
                <h4>{spot.title}</h4>
                {active !== 1 && <p>{spot.text}</p>}
                {active === 0 && (
                  <a href="https://www.yna.co.kr/amp/view/AKR20091128056200017" target="_blank" rel="noreferrer">
                    당시 보도 읽기 ↗
                  </a>
                )}
                {active === 1 && (
                  <button className={s.pickup} type="button" onClick={openStand} aria-haspopup="dialog">
                    <Newspaper size={19} /> 그날의 신문 펼치기 <ArrowRight size={17} />
                  </button>
                )}
                {active === 2 && (
                  <>
                    <textarea
                      aria-label="추억 엽서"
                      maxLength={150}
                      value={letter}
                      onChange={(e) => {
                        setLetter(e.target.value);
                        setNotice('');
                      }}
                    />
                    <button type="button" disabled={stored === letter} onClick={saveNote}>
                      {letter ? '이 기기에 엽서 저장' : '저장한 엽서 지우기'}
                    </button>
                    <small>{notice}</small>
                  </>
                )}
              </div>
              {seal}
            </section>
            <footer>
              {collected === 3
                ? '명동 스탬프 세 개를 모두 모았어요.'
                : '지도에서 장소를 골라 세 곳의 스탬프를 모아보세요.'}
              {date && collected > 0 && <Link href="/timemachine/drawer#stamps">　내 스탬프 보기 →</Link>}
            </footer>
            <dialog
              ref={stand}
              className={s.stand}
              aria-label="서울경제 가판대에서 신문 읽기"
              onClose={(event) => { if (event.target === event.currentTarget) setReading(false); }}
            >
              {reading && (
                <>
                  <div className={s.rail}>
                    <button type="button" onClick={() => stand.current?.close()}>
                      <ArrowLeft size={18} /> 거리로
                    </button>
                    <strong>서울경제 가판대</strong>
                    <span aria-live="polite">현장 스탬프 {collected} / 3</span>
                  </div>
                  <div className={s.counter}>
                    <div
                      className={s.sheet}
                      style={{ '--issue': 'url("' + newspaperPreviewUrl(day) + '")' } as React.CSSProperties}
                    >
                      <ArchiveIssue date={day} />
                    </div>
                    <section className={s.ticket}>
                      <small>명동　 /　 2009.11.28 토요일</small>
                      <h2>그날 아침, 서울경제</h2>
                      <div className={s.story}>
                        <h4>이날의 기사</h4>
                        {news.status === 'ok' ? (
                          <>
                            {news.substitutedFor && <p>{news.substitutedFor} 대체 지면</p>}
                            {news.articles.map((a) => (
                              <details key={a.id}>
                                <summary>{a.title}</summary>
                                <p>{a.excerpt || a.summary}</p>
                                {a.href && (
                                  <a href={a.href} target="_blank" rel="noreferrer">
                                    서울경제 원문 ↗
                                  </a>
                                )}
                              </details>
                            ))}
                          </>
                        ) : (
                          <p>
                            {news.status === 'loading' ? '지면을 찾고 있어요.' : '이날의 지면을 불러올 수 없습니다.'}
                          </p>
                        )}
                      </div>
                      {seal}
                    </section>
                  </div>
                </>
              )}
            </dialog>
          </div>
        )}
      </dialog>
    </>
  );
}
