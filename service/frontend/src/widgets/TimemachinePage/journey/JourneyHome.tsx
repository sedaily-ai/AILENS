'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Fragment, useRef, useState, useEffect, useMemo } from 'react';
import { ArrowUpRight, ArrowRight, ArrowLeft, Search, X, Newspaper, RotateCcw, LayoutGrid, Grid3X3 } from 'lucide-react';
import { pageNumbers, swipe, thumbnail } from './pagination';
import { buildArchive, PAGE_SIZE, type ArchivePage } from './archive';
import { series as initial, cardImage } from './memoryCardData';
import { MemoryNav } from '@/features/news-feed';
import { sources, sceneImage } from '@/features/news-feed/components/memory/data/dialStories';
import { journey } from './journey';
import s from './journey.module.css';

type Story = typeof initial[number]['cards'][number];
const issue = (date:string) => '/timemachine/result#date='+date;
const fallback=buildArchive(initial);
async function loadPage(query:string,signal:AbortSignal):Promise<ArchivePage> {
  const preview=process.env.NODE_ENV==='development' && location.host==='127.0.0.1:3000';
  const response=await fetch('/api/memory-archive?'+query+(preview?'&preview=1':''),{signal,cache:'no-store'});
  if (!response.ok) throw new Error('Archive unavailable');
  return response.json();
}

export function JourneyHome() {
  const [loaded,setLoaded] = useState(false);
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('');
  const [filterYear,setFilterYear] = useState('');
  const [section,setSection] = useState('');
  const [page,setPage] = useState(0);
  const [focusYear,setFocusYear] = useState(2002);
  const [birth,setBirth] = useState<number|null>(null);
  const [dense,setDense] = useState(false);
  const [data,setData] = useState<ArchivePage>(()=>fallback(new URLSearchParams()));
  const [pending,setPending] = useState(true);
  const [error,setError] = useState(false);
  const [moreError,setMoreError]=useState(false);
  const [retry,setRetry] = useState(0);
  const {years,sections,previewCount,featured,items:matches,total,topics} = data;
  const pageCount = Math.ceil(total/PAGE_SIZE);
  const dialog = useRef<HTMLDialogElement>(null);
  const [reading,setReading] = useState<{deck:Story[];pos:number;start:number;count:number;feature:boolean}|null>(null);
  const [turning,setTurning] = useState(false);
  const [turnError,setTurnError] = useState(false);
  const turnRequest = useRef<AbortController|null>(null);
  const touch=useRef<{x:number;y:number}|null>(null);
  const blockClick=useRef(0);
  const more=useRef(false);
  const rollback=useRef<string|null>(null);
  const [mobile,setMobile]=useState(false);
  const pager=useRef<HTMLDivElement>(null);
  const grid=useRef<HTMLDivElement>(null);
  const returnTo=useRef<{pos:number;top:number}|null>(null);
  const openedAt=useRef(0);
  const firstIndex=(data.page-1)*PAGE_SIZE-Math.floor(Math.max(0,matches.length-1)/PAGE_SIZE)*PAGE_SIZE;
  const visible=mobile ? matches : matches.slice((data.page-1)*PAGE_SIZE-firstIndex);
  const offset=mobile ? firstIndex : (data.page-1)*PAGE_SIZE;
  useEffect(()=>{
    const media=window.matchMedia?.('(max-width:740px)');
    if (!media) return;
    const update=()=>setMobile(media.matches);
    update();
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    const target=returnTo.current;
    if (!target || reading || pending || page!==data.page-1) return;
    const button=grid.current?.querySelectorAll('button')[target.pos-offset];
    if (!button) {returnTo.current=null;return;}
    returnTo.current=null;
    button.focus({preventScroll:true});
    window.scrollBy?.(0,button.getBoundingClientRect().top-target.top);
  },[reading,pending,page,data,offset]);
  const story = reading?.deck[reading.pos-reading.start];
  const pos = reading?.pos ?? 0;
  useEffect(()=>{
    const restore=window.setTimeout(()=>{
      try {
        const saved=JSON.parse(window.sessionStorage.getItem('memory-archive-v1')??'null');
        if (saved) {
          if (Number.isInteger(saved.focusYear) && saved.focusYear>=1960 && saved.focusYear<=2099) setFocusYear(saved.focusYear);
          if (typeof saved.filterYear==='string' && /^(\d{4}|undated)$/.test(saved.filterYear)) setFilterYear(saved.filterYear);
          if (typeof saved.section==='string') setSection(saved.section);
          if (typeof saved.topic==='string') setCategory(saved.topic);
          if (typeof saved.query==='string') setQuery(saved.query.slice(0,200));
          if (Number.isInteger(saved.page) && saved.page>=0 && saved.page<1000000) setPage(saved.page);
          setDense(saved.dense===true);
        }
      } catch { /* Storage is optional. */ }
      setLoaded(true);
    },0);
    return ()=>{window.clearTimeout(restore);turnRequest.current?.abort();};
  },[]);
  useEffect(()=>{
    more.current=false;
  },[query,category,filterYear,section,focusYear]);
  const params = useMemo(()=>new URLSearchParams({
    q:query.trim(),topic:category,year:filterYear,section,focus:String(focusYear),page:String(page+1)
  }).toString(),[query,category,filterYear,section,focusYear,page]);
  useEffect(()=>{
    if (!loaded) return;
    if (rollback.current===params) {
      rollback.current=null;
      return;
    }
    rollback.current=null;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      setPending(true);
      setError(false);
      setMoreError(false);
      try {
        const result=await loadPage(params,controller.signal);
        if (controller.signal.aborted) return;
        if (category && !result.topics.includes(category)) setCategory('');
        if (section && !result.sections.includes(section) && !(section==='시안' && result.previewCount)) setSection('');
        if (filterYear && (filterYear==='undated' ? !result.undated : !result.years[filterYear])) setFilterYear('');
        if (page>0 && !result.items.length) setPage(Math.max(0,Math.ceil(result.total/PAGE_SIZE)-1));
        const append=more.current;
        more.current=false;
        setData(old=>append && old.page+1===result.page && result.items.length && old.total===result.total
          ? {...result,items:old.items.concat(result.items)} : result);
      } catch {
        if (!controller.signal.aborted) {
          if (more.current) {
            more.current=false;
            const previous=new URLSearchParams(params);
            previous.set('page',String(page));
            rollback.current=previous.toString();
            setPage(page-1);
            setMoreError(true);
            return;
          }
          setError(true);
          setData(fallback(new URLSearchParams(params)));
        }
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    },query ? 170 : 0);
    return ()=>{clearTimeout(timer); controller.abort();};
  },[loaded,params,page,query,category,filterYear,section,retry]);
  useEffect(()=>{
    if (!loaded) return;
    try {
      window.sessionStorage.setItem('memory-archive-v1',JSON.stringify({
        focusYear,filterYear,section,query,topic:category,page,dense
      }));
    } catch { /* Storage is optional. */ }
  },[loaded,focusYear,filterYear,section,query,category,page,dense]);
  useEffect(()=>{
    const connection=(window.navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
    if (pending || error || reading || !pager.current || page+1>=pageCount ||
        connection?.saveData || connection?.effectiveType?.includes('2g') ||
        typeof IntersectionObserver==='undefined') return;
    const controller=new AbortController();
    const observer=new IntersectionObserver(entries=>{
      if (!entries.some(entry=>entry.isIntersecting)) return;
      observer.disconnect();
      const next=new URLSearchParams(params);
      next.set('page',String(page+2));
      void loadPage(next.toString(),controller.signal).then(async result=>{
        for (const card of result.items.slice(0,4)) {
          if (controller.signal.aborted) break;
          const image=new window.Image();
          image.fetchPriority='low';
          image.src=thumbnail(cardImage(card));
          await image.decode?.().catch(()=>{});
        }
      }).catch(()=>{ /* Prefetch is optional. */ });
    },{rootMargin:'450px'});
    observer.observe(pager.current);
    return ()=>{observer.disconnect();controller.abort();};
  },[params,page,pageCount,pending,error,reading]);
  const goPage = (n:number) => {
    setPage(n);
    document.getElementById('memory-cards')?.scrollIntoView?.();
  };
  const chooseYear = (year:number) => {
    setFocusYear(year);
    setFilterYear('');
    setPage(0);
  };
  const stops=journey(years,birth);
  const picture=sources.get(focusYear);
  const open = (feature:boolean,i:number) => {
    if (pending) return;
    const start=feature?0:offset;
    if (!feature) openedAt.current=grid.current?.querySelectorAll('button')[i]?.getBoundingClientRect().top ?? 0;
    setReading({deck:feature?featured:visible,pos:start+i,start,count:feature?data.featureCount:total,feature});
    setTurnError(false);
    if (!dialog.current?.open) dialog.current?.showModal();
  };
  const turn = async(step:number)=>{
    if (!reading || turnRequest.current) return;
    const next=reading.pos+step;
    if (next<0 || next>=reading.count) return;
    setTurnError(false);
    if (reading.deck[next-reading.start]) {
      setReading({...reading,pos:next});
      return;
    }
    const controller=new AbortController();
    turnRequest.current=controller;
    setTurning(true);
    try {
      const target=Math.floor(next/PAGE_SIZE);
      const search=new URLSearchParams(params);
      search.set('page',String(target+1));
      if (reading.feature) search.set('mode','featured');
      const result=await loadPage(search.toString(),controller.signal);
      if (controller.signal.aborted) return;
      if (!result.items[next%PAGE_SIZE]) throw new Error('Page changed');
      setReading({...reading,deck:result.items,pos:next,start:target*PAGE_SIZE,count:result.total});
    } catch {
      if (!controller.signal.aborted) setTurnError(true);
    } finally {
      if (turnRequest.current===controller) {
        turnRequest.current=null;
        setTurning(false);
      }
    }
  };
  const lastYear = stops.last;
  const birthList = Array.from({length:lastYear-1959},(_,i)=>lastYear-i);
  return <main className={s.page} id="main-content">
    <MemoryNav current="memories" />
    <div className={s.wrap}>
      <div className={s.mast}>
        <span>서울경제 <b>{previewCount?'비공개 시안':'기록관'}</b></span>
        <h1>그때 그 시절</h1>
        <span>1960 — {lastYear}</span>
      </div>
      <section id="journey" aria-label="나의 시대 여행">
        <div className={s.spread}>
          <div className={s.lead}>
            <Image unoptimized fill loading="eager" key={focusYear}
              src={picture ? sceneImage(focusYear) : '/timemachine/living-room.webp'} alt="" />
            <div className={s.caption}>
              <span>{birth===null ? '서울경제 기록전' : focusYear===birth ? '내가 태어난 해' :
                focusYear>birth ? '태어난 지 '+(focusYear-birth)+'년' : '태어나기 '+(birth-focusYear)+'년 전'}
                {'　/　'}{picture?'AI 삽화':'공통 배경 삽화'}</span>
              <div className={s.year}>{focusYear}</div>
              <h2>{focusYear===2002?'거리가 붉게 물든 여름':picture?.title ?? featured[0]?.title}</h2>
            </div>
            {picture && <Link prefetch={false} className={s.issue} href={issue(picture.date)}>
              <Newspaper size={16}/>{picture.date.replaceAll('-','. ')} 지면</Link>}
          </div>
          <div className={s.features}>
            <div className={s.featureHead}>
              <h2 aria-live="polite">{data.exact?'그해 신문 속 이야기':'가까운 해의 기록'}</h2>
              <select aria-label="보고 싶은 연도" value={focusYear} onChange={e=>chooseYear(Number(e.target.value))}>
                {stops.available.map(y=><option value={y} key={y}>{y}년</option>)}
              </select>
            </div>
            {featured.slice(0,2).map((card,i)=>
              <button className={s.feature} key={cardImage(card)} onClick={()=>open(true,i)}>
                <Image unoptimized width={140} height={175} alt="" src={thumbnail(cardImage(card))}/>
                <span><time dateTime={card.dateISO}>{card.dateISO.replaceAll('-', '. ')}</time>
                  <strong>{card.title}</strong>
                  <small>카드 읽기 <ArrowUpRight size={15}/></small></span>
              </button>)}
            {data.exact && <button className={s.allYear} onClick={()=>{
              setFilterYear(String(focusYear)); setSection(''); setQuery(''); setCategory(''); goPage(0);
            }}>{focusYear}년 카드 {data.featureCount.toLocaleString('ko-KR')}장 모두 보기 <ArrowRight size={18}/></button>}
          </div>
        </div>
        <div className={s.track}>
          <label>내 연표
            <select aria-label="태어난 연도" value={birth ?? ''} onChange={e=>{
              const value=e.target.value ? Number(e.target.value) : null;
              setBirth(value);
              chooseYear(value===null ? 2002 : journey(years,value).years[0]);
            }}>
              <option value="">출생연도 선택</option>
              {birthList.map(y=><option value={y} key={y}>{y}년생</option>)}
            </select>
          </label>
          <div role="group" aria-label="연표에서 이동" className={s.stops}>
            {Array.from(new Set([...stops.years,focusYear])).sort((a,b)=>a-b).map(y=>
              <button key={y} ref={el=>{if(el && y===focusYear && el.parentElement) {
                const rail=el.parentElement;
                rail.scrollLeft=el.offsetLeft-(rail.clientWidth-el.offsetWidth)/2;
              }}} aria-pressed={focusYear===y} onClick={()=>chooseYear(y)}>
                {y}<small>{birth===null ? y===1960?'창간':y===stops.last?'최근':y===focusYear?'선택한 해':'' : y===birth?'출생': (y>birth?'+':'')+(y-birth)+'년'}</small>
              </button>)}
          </div>
        </div>
        {birth!==null && !stops.available.includes(birth) && <p>{birth}년 자료가 없어 가까운 해부터 표시합니다.</p>}
      </section>
      <section aria-label="카드 아카이브" id="memory-cards" className={s.archive}>
        <div className={s.toolbar}>
          <h2>카드 아카이브 <span aria-live="polite">{total.toLocaleString('ko-KR')}장</span></h2>
          <label className={s.search}><Search size={18}/><input maxLength={200} type="search" aria-label="추천 카드뉴스 검색" value={query}
            onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder="제목, 주제, 기사번호 검색"/></label>
          <select aria-label="카드 보도연도" value={filterYear} onChange={e=>{setFilterYear(e.target.value);setPage(0);}}>
            <option value="">모든 연도 · {data.size}장</option>
            {Object.entries(years).map(([y,n])=><option key={y} value={y}>{y}년 · {n}장</option>)}
            {data.undated>0 && <option value="undated">비교 자료 · {data.undated}장</option>}
          </select>
          {previewCount>0 && <select aria-label="검수 분류" value={section} onChange={e=>{setSection(e.target.value);setPage(0);}}>
            <option value="">모든 검수 분류</option>
            <option value="시안">같은 기사의 여러 시안</option>
            {sections.map(v=><option value={v} key={v}>{v}</option>)}
          </select>}
        </div>
        {!previewCount && <p className={s.disclosure}>서울경제 보도를 AI로 재구성했습니다. 검수 중인 자료가 포함되어 있어 그림과 문구에 오류가 있을 수 있습니다.</p>}
        <div className={s.topicBar}>
          <div className={s.tabs} role="group" aria-label="주제 선택">
            {['전체',...topics].map((name,i)=><button key={name} aria-pressed={category===(i?name:'')}
              onClick={()=>{setCategory(i?name:'');setPage(0);}}>{name}</button>)}
          </div>
          <button className={s.reset} onClick={()=>{setQuery('');setCategory('');setFilterYear('');setSection('');setPage(0);}}>
            <RotateCcw size={14}/> 초기화</button>
        </div>
        <div className={s.summary}>
          <span>{filterYear==='undated'?'비교 자료':filterYear?filterYear+'년 기사':focusYear+'년과 가까운 순서'}</span>
          {previewCount>0 && <a href="http://127.0.0.1:3245/" target="_blank" rel="noreferrer">비공개 미리보기 · 우선 검토 425장 <ArrowUpRight size={14}/></a>}
          <div role="group" aria-label="보기 방식">
            <button aria-label="크게 보기" aria-pressed={!dense} onClick={()=>setDense(false)}><LayoutGrid size={18}/></button>
            <button aria-label="작게 보기" aria-pressed={dense} onClick={()=>setDense(true)}><Grid3X3 size={18}/></button>
          </div>
        </div>
        {error && <p role="alert">목록을 가져오지 못해 기본 카드만 표시합니다. <button onClick={()=>setRetry(n=>n+1)}>다시 시도</button></p>}
        {!pending && !matches.length && <p className={s.empty}>조건에 맞는 카드가 없습니다. 검색어나 필터를 바꿔 보세요.</p>}
        <div ref={grid} className={s.posters} aria-busy={pending} data-dense={dense}>
          {visible.map((c,i)=>
            <button key={cardImage(c)} onClick={()=>open(false,i)}>
              <span className={s.print}><Image unoptimized width={400} height={500} src={thumbnail(cardImage(c))} alt={c.alt}/></span>
              <small>{c.dateISO.replaceAll('-','. ') || '비교 자료'}{c.status && <em>{c.status}</em>}</small>
              <strong>{c.title}</strong>
            </button>)}
        </div>
        {moreError && <p role="alert">다음 카드를 불러오지 못했습니다. 더 보기를 다시 눌러 주세요.</p>}
        <div ref={pager}>
          {pageCount>1 && !mobile && <nav className={s.paging} aria-label="카드 페이지">
            <button disabled={!page || pending} onClick={()=>goPage(page-1)}>← 이전</button>
            {pageNumbers(page,pageCount).map((n,i,list)=><Fragment key={n}>
              {i>0 && n-list[i-1]>1 && <span aria-hidden="true">…</span>}
              <button aria-label={n+1+'페이지'} aria-current={page===n?'page':undefined}
                disabled={pending} onClick={()=>goPage(n)}>{n+1}</button>
            </Fragment>)}
            <button disabled={pending || page+1>=pageCount} onClick={()=>goPage(page+1)}>다음 →</button>
            <select aria-label="페이지 이동" value={page} disabled={pending} onChange={e=>goPage(Number(e.target.value))}>
              {Array.from({length:pageCount},(_,n)=><option key={n} value={n}>{n+1} / {pageCount}</option>)}
            </select>
          </nav>}
          {mobile && pageCount>1 && <div className={s.more}>
            {offset>0 && <button disabled={pending} onClick={()=>goPage(0)}>처음부터 보기</button>}
            {page+1<pageCount && <button disabled={pending} onClick={()=>{setMoreError(false);more.current=true;setPage(page+1);}}>
              {pending?'불러오는 중…':Math.min(PAGE_SIZE,total-(page+1)*PAGE_SIZE)+'장 더 보기'}
            </button>}
            <span aria-live="polite">{offset+1}–{offset+visible.length} / {total.toLocaleString('ko-KR')}장</span>
          </div>}
        </div>
      </section>
      <footer className={s.foot}>서울경제 기사와 지면을 바탕으로 AI로 그린 삽화입니다. 당시 모습과 다를 수 있습니다.</footer>
    </div>
    <dialog className={s.reader} ref={dialog} aria-label="카드뉴스 읽기" onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="ArrowLeft") turn(-1);
      if(e.key==='ArrowRight') turn(1);
    }} onClose={()=>{
      turnRequest.current?.abort();
      turnRequest.current=null;
      setTurning(false);
      if (reading && !reading.feature) {
        returnTo.current={pos:reading.pos,top:openedAt.current};
        if (reading.pos<offset || reading.pos>=offset+visible.length) {
          const target=Math.floor(reading.pos/PAGE_SIZE);
          more.current=mobile && target===page+1;
          setPage(target);
        }
      }
      touch.current=null;
      blockClick.current=0;
      setReading(null);
    }}>
      <div><button disabled={!pos || turning} onClick={()=>turn(-1)} aria-label="이전 카드"><ArrowLeft/></button>
        <span aria-live="polite">{pos+1} / {reading?.count}</span>
        <button disabled={turning || pos+1>=(reading?.count??0)} onClick={()=>turn(1)} aria-label="다음 카드"><ArrowRight/></button>
        <button onClick={()=>dialog.current?.close()} aria-label="닫기"><X/></button></div>
      {turnError && <p role="alert">카드를 불러오지 못했습니다. 다시 넘겨 주세요.</p>}
      {story && <article key={cardImage(story)}
        onTouchStart={e=>{
          const p=e.touches[0];
          touch.current=e.touches.length===1 ? {x:p.clientX,y:p.clientY} : null;
        }}
        onTouchCancel={()=>{touch.current=null;}}
        onTouchEnd={e=>{
          const start=touch.current;
          touch.current=null;
          if (!start || e.touches.length || !e.changedTouches.length) return;
          const p=e.changedTouches[0];
          const step=swipe(p.clientX-start.x,p.clientY-start.y);
          if (step) {blockClick.current=Date.now()+400;void turn(step);}
        }}
        onClickCapture={e=>{if (Date.now()<blockClick.current) e.preventDefault();}}>
        <aside><small>서울경제 기사·지면 기반 AI 삽화{story.status && story.status!=='AI 재구성' && ' · '+story.status}</small>
        <h2>{story.title}</h2>
        {story.status==='AI 재구성' && <p>당시 보도를 바탕으로 AI가 재구성한 자료입니다. 개별 검수가 끝나지 않아 그림과 문구에 오류가 있을 수 있습니다. 원문과 함께 확인해 주세요.</p>}
        <div className={s.actions}>
          {story.id && <a href={'https://www.bigkinds.or.kr/v2/news/newsDetailView.do?newsId=02100311.'+story.id} target="_blank" rel="noreferrer">기사 원문 ↗</a>}
          {story.dateISO && <a href={issue(story.dateISO)} target="_blank" rel="noreferrer">{story.dateISO} 신문 ↗</a>}
        </div>
        {story.text && <p>{story.text}</p>}</aside>
        <a href={cardImage(story)} target="_blank" rel="noreferrer"><Image loading="eager" unoptimized src={cardImage(story)} alt={story.alt} width={700} height={875}/></a>
      </article>}
    </dialog>
  </main>;
}
