import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Pause, Play, RotateCcw } from 'lucide-react';
import { newspaperImageUrl } from '../birthday/lib/newspaperUrls';
import { editionUrl } from './lib/editionUrl';
import s from './archiveSequence.module.css';

// 1면을 440px 폭으로 보았을 때의 왼쪽, 위쪽, 폭. 모든 장면은 2:1 비율.
type Shot = {
  date: string;
  frame: [number, number, number];
  label: string;
  alt: string;
  caption: string;
};

const sequences = {
  gum: [
    { date: '2007-04-21', frame: [194, 71, 198], label: '전성기', alt: '제과업계 반도체라는 표현이 실린 껌 시장 기사',
      caption: '2007년 봄. 신문은 작은 껌 한 통에서 반도체를 떠올렸다.' },
    { date: '2013-11-02', frame: [77, 188, 217], label: '우승 사진', alt: '한국시리즈 우승에 환호하는 삼성 선수들',
      caption: '6년 뒤, 한국시리즈 우승의 환호가 1면을 채웠다. 사진 오른쪽 위로 눈을 돌려 보자.' },
    { date: '2013-11-02', frame: [292, 76, 144], label: '사진 옆 기사', alt: '야구 사진 오른쪽 위에 실린 껌의 눈물 제목',
      caption: '같은 날, 그 옆에 실린 제목은 네 글자였다. ‘껌의 눈물’.' },
  ],
  team: [
    { date: '1997-11-03', frame: [142, 43, 296], label: '위기', alt: '기업 돈가뭄 극한상황이라는 제목과 회의 사진',
      caption: '1997년 11월. 기업들이 자금을 구하지 못하던 시절, 신문은 ‘돈가뭄’이라는 말을 썼다.' },
    { date: '1997-11-03', frame: [118, 208, 320], label: '화의 신청', alt: '해태 4개사 화의 신청 소식을 전하는 세로 제목',
      caption: '사진 아래, 세로로 적힌 두 글자. 해태. 네 계열사가 화의를 신청했다.' },
    { date: '1998-05-23', frame: [286, 326, 152], label: '이듬해', alt: '해태그룹 사실상 해체라는 기사 제목',
      caption: '이듬해 5월. ‘사실상 해체’라는 제목 아래에는 야구단을 살리는 안도 있었다.' },
  ],
  price: [
    { date: '2010-02-03', frame: [235, 405, 204], label: '광고', alt: '보라색 바탕에 글자로 그린 노란 자동차 광고',
      caption: '2010년 2월 3일. 신문 오른쪽 아래에 글자로 그린 자동차 한 대가 서 있다.' },
    { date: '2010-02-03', frame: [3, 421, 197], label: '왼쪽 기사', alt: '식품가격 인하 확산이라는 제목 아래 놓인 가격표',
      caption: '광고 왼편에는 라면과 과자의 가격표가 있다. 바뀌기 전과 후의 숫자가 나란히 놓였다.' },
    { date: '2010-02-03', frame: [48, 502, 103], label: '가격표', alt: '가격표에 적힌 제품별 가격 변경 내역',
      caption: '초코파이 한 상자는 200원 인하. 그런데 값을 그대로 둔 과자도 더 저렴해졌다.' },
  ],
} satisfies Record<string, Shot[]>;

export type ArchiveStory = keyof typeof sequences;

const marks = {
  gum: ['M6 30Q28 29 45 30', '', 'M37 25Q55 29 88 26'],
  team: ['M39 27Q67 26 90 27', 'M64 3Q66 24 64 44', 'M9 21Q49 23 91 21'],
  price: ['', 'M5 13Q39 12 81 13', 'M26 17Q46 18 71 17'],
};

type PageState = 'loading' | 'ready' | 'original' | 'originalReady' | 'missing';

function pageUrl(date: string, status?: PageState) {
  return status === 'original' || status === 'originalReady' || status === 'missing'
    ? newspaperImageUrl(date) : editionUrl(date);
}

export function ArchiveSequence({ story }: { story: ArchiveStory }) {
  const shots = sequences[story];
  const figure = useRef<HTMLElement>(null);
  const [nearby, setNearby] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pages, setPages] = useState<Record<string, PageState>>({});
  const last = index === shots.length - 1;
  const shot = shots[index];
  const status = pages[shot.date] ?? 'loading';
  const ready = status === 'ready' || status === 'originalReady';
  const [x, y, width] = shot.frame;
  const dates = [...new Set(shots.map(item => item.date))];

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: '900px' });
    if (figure.current) observer.observe(figure.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !ready) return;
    const timer = window.setTimeout(() => {
      if (last) setPlaying(false);
      else setIndex(index + 1);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [index, last, playing, ready]);

  return <figure ref={figure} className={s.sequence} aria-label="서울경제 1면 들여다보기">
    <div className={s.collage} style={{ '--page': ready ? `url("${pageUrl(shot.date, status)}")` : 'none' } as React.CSSProperties}>
      <header>
        <time dateTime={shot.date}>{shot.date.replaceAll('-', '.')}</time>
        <Link href={`/timemachine/result#date=${shot.date}`} prefetch={false} onClick={() => setPlaying(false)}>
          서울경제 1면 보기 <ArrowUpRight size={15} />
        </Link>
      </header>
      <div className={s.paper}>
        <div className={s.window}>
          {nearby && dates.map(date => {
            const active = shot.date === date;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={date} alt={active ? shot.alt : ''} aria-hidden={!active}
                src={pageUrl(date, pages[date])}
                onLoad={event => {
                  const original = event.currentTarget.getAttribute('src') === newspaperImageUrl(date);
                  setPages(prev => ({ ...prev, [date]: original ? 'originalReady' : 'ready' }));
                }}
                onError={() => {
                  setPages(prev => ({ ...prev, [date]: prev[date] === 'original' ? 'missing' : 'original' }));
                }}
                style={{
                  width: `${44000 / width}%`, left: `${-100 * x / width}%`, top: `${-200 * y / width}%`,
                  visibility: active && ready ? 'visible' : 'hidden',
                }} />
            );
          })}
          {ready && marks[story][index] && <svg key={index} className={s.pencil} viewBox="0 0 100 50" aria-hidden="true">
            <path d={marks[story][index]} />
          </svg>}
          {!ready && <div className={s.placeholder} role="status">
            <strong>{shot.alt}</strong>
            {status === 'missing'
              ? <button type="button" onClick={() => setPages(prev => ({ ...prev, [shot.date]: 'loading' }))}>지면 다시 불러오기</button>
              : '신문을 펼치고 있어요…'}
          </div>}
        </div>
      </div>
    </div>
    <figcaption aria-live="polite">{shot.caption}</figcaption>
    <div className={s.controls}>
      <button type="button" className={s.play} onClick={() => {
        if (!playing && last) setIndex(0);
        setPlaying(!playing);
      }}>
        {playing ? <Pause size={15} /> : last ? <RotateCcw size={15} /> : <Play size={14} fill="currentColor" />}
        {playing ? '정지' : last ? '다시' : '재생'}
      </button>
      {shots.map(({ label }, i) => <button type="button" key={label} aria-current={index === i ? 'step' : undefined}
        onClick={() => { setPlaying(false); setIndex(i); }}>{label}</button>)}
    </div>
  </figure>;
}

export function PriceComparison() {
  const [grams, setGrams] = useState(98);
  const saving = (grams - 89) / grams * 100;
  const discount = (3200 - 3000) / 3200 * 100;
  return <section className={s.compare} aria-label="과자 가격 비교">
    <h3>몇 g부터 죠리퐁의 할인 효과가 더 클까?</h3>
    <label>한 봉지 무게를 바꿔 보세요 <strong>{grams}g</strong>
      <input type="range" aria-label="죠리퐁 한 봉지 무게" min={89} max={98} value={grams} aria-valuetext={`${grams}그램`}
        onChange={event => setGrams(Number(event.target.value))} />
    </label>
    <div>초코파이 <i style={{ width: `${discount * 10}%` }} /> <b>{discount.toFixed(2)}%</b></div>
    <div>죠리퐁 <i style={{ width: `${saving * 10}%` }} /> <b>{saving.toFixed(2)}%</b></div>
    <output>{grams === 98 ? '당시 발표한 98g 기준' : `89g에서 ${grams - 89}g 더 담는다고 가정`}<br />
      1g당 가격은 {saving > discount ? '죠리퐁' : '초코파이'} 쪽이 {Math.abs(saving - discount).toFixed(2)}%p 더 내려갑니다.
    </output>
  </section>;
}
