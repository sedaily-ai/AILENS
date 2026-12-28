'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState, useSyncExternalStore } from 'react';
import { ArrowUpRight, ArrowRight, ArrowLeft, Search, X, Newspaper } from 'lucide-react';
import { series, cardImage } from './memoryCardData';
import { TimemachineDial } from '../TimemachineDial';
import { sources, sceneImage } from '@/features/news-feed/components/memory/data/dialStories';
import { journey } from './journey';
import s from './journey.module.css';

const covers = ['eras/1999','cinema','living-room','ballpark','eras/1998','ramen','eras/2009','eras/2002'];
const all = series.flatMap(group => group.cards).sort((a,b)=>a.dateISO.localeCompare(b.dateISO));
type Story = typeof all[number];
const issue = (date:string) => '/timemachine/result#date='+date;
const asset = (path:string) => '/timemachine/'+path+'.webp';
const years: Record<string,number> = {};
for (const card of all) {
  const year = card.dateISO.slice(0,4);
  years[year] = (years[year] ?? 0) + 1;
}

function watchHash(refresh:()=>void) {
  window.addEventListener('hashchange', refresh);
  return () => window.removeEventListener('hashchange', refresh);
}
const showDial = () => /^#(dial$|find$|curation$|year=|date=|shelf=)/.test(location.hash);

export function JourneyHome() {
  const classic = useSyncExternalStore(watchHash,showDial,()=>false);
  return classic ? <TimemachineDial/> : <Journey/>;
}

function Journey() {
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState(-1);
  const needle = query.trim().toLowerCase();
  const matches = series.flatMap((group,i) =>
    category!==-1 && category!==i ? [] : group.cards.filter(card =>
      [group.name,group.title,card.title,card.dateISO,card.text].join(' ').toLowerCase().includes(needle)));
  const [birth,setBirth] = useState<number|null>(null);
  const [focusYear,setFocusYear] = useState(2002);
  const stops = journey(years,birth);
  const picture = sources.get(focusYear);
  const highlights = all.filter(c=>c.dateISO.startsWith(String(focusYear)));
  const related = series.find(g=>g.cards.some(c=>c.id===highlights[0]?.id));
  const [reading,setReading] = useState<{deck: Story[]; pos:number}>({deck:[],pos:0});
  const dialog = useRef<HTMLDialogElement>(null);
  const {deck,pos} = reading;
  const story = deck[pos];
  const open = (cards:Story[],i=0) => {
    setReading({deck:cards,pos:i});
    dialog.current?.showModal();
  };
  const turn = (step:number) => {
    if (deck[pos+step]) setReading({deck,pos:pos+step});
  };
  const ordered = series.map((_,i)=>i);
  {
    const distance = (i:number) => Math.min(...series[i].cards.map(c=>Math.abs(Number(c.dateISO.slice(0,4))-focusYear)));
    ordered.sort((a,b)=>distance(a)-distance(b));
  }
  const lastYear = stops.last;
  const birthList = Array.from({length:lastYear-1959},(_,i)=>lastYear-i);
  const deckButton = (idx:number) => {
    const entry=series[idx];
    const start = entry.cards.reduce((closest,c,i) =>
      Math.abs(Number(c.dateISO.slice(0,4))-focusYear) < Math.abs(Number(entry.cards[closest].dateISO.slice(0,4))-focusYear) ? i : closest,0);
    return <button className={s.cover} key={idx} onClick={()=>open(entry.cards,start)}>
      {idx === 4 ? <span className={s.snacks}/> : <Image unoptimized width={600} height={360} src={asset(covers[idx])} alt="" />}
      <small>{entry.name}　/　{entry.cards.length}장{' · '+entry.cards[start].dateISO.slice(0,4)+'년부터'}</small>
      <strong>{entry.title}</strong>
    </button>;
  };
  return <main className={s.page} id="main-content">
    <div className={s.wrap}>
      <header className={s.head}>
        <Link href="/" className={s.brand}>서울경제 <span>타임머신</span></Link>
        <nav aria-label="타임머신 메뉴">
          <a href="#dial">날짜 찾기</a>
          <Link href="/timemachine/collections">컬렉션</Link>
          <Link href="/timemachine/my">내 보관함</Link>
        </nav>
      </header>
      <section aria-label="나의 시대 여행" className={s.journey}>
        <div className={s.gallery}>
          <Image unoptimized fill loading="eager" key={focusYear}
            src={picture ? sceneImage(focusYear) : asset('living-room')} alt="" />
          <div className={s.caption} aria-live="polite">
            <span className={s.tag}>{birth === null ? '서울경제 기록전' : focusYear===birth ? '내가 태어난 해' :
              focusYear>birth ? '태어난 지 '+(focusYear-birth)+'년' : '태어나기 '+(birth-focusYear)+'년 전'}
              {picture ? '　·　AI 삽화' : '　·　공통 배경 삽화'}</span>
            <div className={s.year}>{focusYear}</div>
            <h1>{focusYear === 2002 ? '거리가 붉게 물든 여름' : picture?.title ?? highlights[0]?.title}</h1>
            <div className={s.gateway}>
              {!!highlights.length && <button onClick={()=>open(highlights)}>
                {related?.name} {highlights.length>1?'외 '+(highlights.length-1)+'장':'읽기'} <ArrowUpRight size={17}/>
              </button>}
              {picture && <Link prefetch={false} href={issue(picture.date)}><Newspaper size={16}/>{picture.date.slice(5).replace('-','.')} 신문</Link>}
            </div>
          </div>
          <label className={s.pick}>연도 이동
            <select aria-label="보고 싶은 연도" value={focusYear} onChange={e=>setFocusYear(Number(e.target.value))}>
              {stops.available.map(y=><option value={y} key={y}>{y}년</option>)}
            </select>
          </label>
        </div>
        <div className={s.track}>
          <label>내 연표
            <select aria-label="태어난 연도" value={birth ?? ''} onChange={e=>{
              const value=e.target.value ? Number(e.target.value) : null;
              setBirth(value);
              setFocusYear(value===null ? 2002 : journey(years,value).years[0]);
            }}>
              <option value="">출생연도 선택</option>
              {birthList.map(y=><option value={y} key={y}>{y}년생</option>)}
            </select>
          </label>
          <div role="group" aria-label="연표에서 이동" className={s.stops} key={birth}>
            {stops.years.map(y=><button key={y} aria-pressed={focusYear===y} onClick={()=>setFocusYear(y)}>
              {y}<small>{birth===null ? y===1960?'창간':y===stops.last?'최근':'기록' : y===birth?'출생': '+'+(y-birth)+'년'}</small>
            </button>)}
          </div>
        </div>
        {birth!==null && !stops.available.includes(birth) && <p className={s.notice}>{birth}년 자료가 없어 {stops.years[0]}년부터 표시합니다.</p>}
      </section>
      <section aria-label="주제별 카드뉴스" id="memory-cards">
        <div className={s.paper}>
          <h2>어떤 기억을 찾으세요?</h2>
          <label><Search size={20}/><input type="search" aria-label="카드뉴스 검색" value={query}
            onChange={e=>setQuery(e.target.value)} placeholder="라면, 미니홈피, 야구장…"/></label>
        </div>
        <div className={s.tabs} role="group" aria-label="주제 선택">
          {['전체',...series.map(g=>g.name)].map((name,i)=><button key={name} aria-pressed={category===i-1} onClick={()=>{setCategory(i-1); setQuery('');}}>{name}</button>)}
        </div>
        {category===-1 && !needle ? <>
          <div className={s.sortHint} aria-live="polite">{focusYear}년과 가까운 순서 · {series.length}개 주제 · {all.length}장</div>
          <div className={s.grid}>{ordered.map(deckButton)}</div>
        </> : <div aria-live="polite">
          <div className={s.sectionTitle}>
            <h2>{category===-1?'검색 결과':series[category].title} · {matches.length}장</h2>
            <button onClick={()=>{ setQuery(''); setCategory(-1); }}>전체 보기</button>
          </div>
          {!matches.length && <p>일치하는 카드가 없습니다. 다른 주제나 검색어를 선택해 주세요.</p>}
          <div className={s.posters}>{matches.map((c,i)=>
            <button key={c.id} onClick={()=>open(matches,i)}>
              <Image unoptimized width={400} height={500} src={cardImage(c)} alt={c.alt}/>
              <small>{c.dateISO}</small><strong>{c.title}</strong>
            </button>)}</div>
        </div>}
      </section>
      <footer className={s.foot}>서울경제 기사와 지면을 바탕으로 AI로 그린 삽화입니다. 당시 모습과 다를 수 있습니다.</footer>
    </div>
    <dialog className={s.reader} ref={dialog} aria-label="카드뉴스 읽기" onKeyDown={e=>{
      if(e.key==="ArrowLeft") turn(-1);
      if(e.key==='ArrowRight') turn(1);
    }} onClose={()=>setReading({deck:[],pos:0})}>
      <div><button disabled={!pos} onClick={()=>turn(-1)} aria-label="이전 카드"><ArrowLeft/></button>
        <span aria-live="polite">{pos+1} / {deck.length}</span>
        <button disabled={pos+1===deck.length} onClick={()=>turn(1)} aria-label="다음 카드"><ArrowRight/></button>
        <button onClick={()=>dialog.current?.close()} aria-label="닫기"><X/></button></div>
      {story && <article key={story.id}>
        <small>서울경제 기사 기반 AI 삽화</small>
        <h2>{story.title}</h2>
        <div className={s.actions}>
          <a href={'https://www.bigkinds.or.kr/v2/news/newsDetailView.do?newsId=02100311.'+story.id} target="_blank" rel="noreferrer">기사 원문 ↗</a>
          <a href={issue(story.dateISO)} target="_blank" rel="noreferrer">{story.dateISO} 신문 ↗</a>
        </div>
        <a href={cardImage(story)} target="_blank" rel="noreferrer"><Image loading="eager" unoptimized src={cardImage(story)} alt={story.alt} width={700} height={875}/></a>
        <p>{story.text}</p>
      </article>}
    </dialog>
  </main>;
}
