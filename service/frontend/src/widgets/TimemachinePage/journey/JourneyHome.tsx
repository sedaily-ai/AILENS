'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState, useEffect, useMemo } from 'react';
import { ArrowUpRight, ArrowRight, ArrowLeft, X, Pencil, LayoutGrid, Grid3X3 } from 'lucide-react';
import { swipe, thumbnail } from './pagination';
import { buildArchive, PAGE_SIZE, type ArchivePage } from './archive';
import { series as initial, cardImage, cardKey, cardPath, cardAlt } from './memoryCardData';
import { MemoryCollections, MemoryNav, Pager, memoryRootClass } from '@/features/news-feed';
import { sources, sceneImage } from '@/features/news-feed/components/memory/data/dialStories';
import { availableYears } from './journey';
import { CardFilter } from './CardFilter';
import { CardRelated, type Related } from './CardRelated';
import { CardTools } from './CardTools';
import { DayLead } from './DayLead';
import { YearPicker } from './YearPicker';
import { sameDay, YEARS_BACK } from './today';
import { kstTodayStr } from '@/shared/lib/date/date';
import s from './journey.module.css';

type Story = typeof initial[number]['cards'][number];
const issue = (date:string) => '/timemachine/result#date='+date;
const fallback=buildArchive(initial);
async function load<T>(query:string,signal:AbortSignal):Promise<T> {
  const preview=process.env.NODE_ENV==='development' && location.host==='127.0.0.1:3000';
  const response=await fetch('/api/memory-archive?'+query+(preview?'&preview=1':''),{signal,cache:'no-store'});
  if (!response.ok) throw new Error('Archive unavailable');
  return response.json();
}
const loadPage=(query:string,signal:AbortSignal)=>load<ArchivePage>(query,signal);
const loadRelated=(key:string,signal:AbortSignal)=>load<{card:Story}&Related>('card='+encodeURIComponent(key),signal);

export function JourneyHome({ today:serverToday }:{ today:string }) {
  const [loaded,setLoaded] = useState(false);
  const [picked,setPicked] = useState<string[]>([]);
  const [searchYear,setSearchYear] = useState<number|null>(null);
  const [filtering,setFiltering] = useState(false);
  const [filterYear,setFilterYear] = useState('');
  const [section,setSection] = useState('');
  const [page,setPage] = useState(0);
  // 고른 해의 오늘을 보여 준다. 고르기 전에는 20년 전이다. 아래 목록과는 상관없다.
  const [today,setToday] = useState(serverToday);
  const [chosenYear,setChosenYear] = useState<number|null>(null);
  const thisYear=Number(today.slice(0,4));
  const dayYear=thisYear-YEARS_BACK;
  const focusYear=chosenYear ?? dayYear;
  const day=sameDay(focusYear,today);
  const [dense,setDense] = useState(false);
  const [data,setData] = useState<ArchivePage>(()=>fallback(new URLSearchParams({focus:day.slice(0,4),day})));
  const [pending,setPending] = useState(true);
  const [error,setError] = useState(false);
  const [moreError,setMoreError]=useState(false);
  const [retry,setRetry] = useState(0);
  const {years,sections,previewCount,featured,items:matches,total,topics} = data;
  const pageCount = Math.ceil(total/PAGE_SIZE);
  const dialog = useRef<HTMLDialogElement>(null);
  const zoom = useRef<HTMLDialogElement>(null);
  const [reading,setReading] = useState<{deck:Story[];pos:number;start:number;count:number;feature:boolean}|null>(null);
  // 비슷한 카드를 눌러 잠시 보는 카드. 보던 자리는 reading에 그대로 남는다.
  const [detour,setDetour] = useState<Story|null>(null);
  const [turning,setTurning] = useState(false);
  const [turnError,setTurnError] = useState(false);
  const turnRequest = useRef<AbortController|null>(null);
  const touch=useRef<{x:number;y:number}|null>(null);
  const blockClick=useRef(0);
  const more=useRef(false);
  const rollback=useRef<string|null>(null);
  const shownList=useRef('');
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
    const button=grid.current?.querySelectorAll<HTMLElement>('[data-card]')[target.pos-offset];
    if (!button) {returnTo.current=null;return;}
    returnTo.current=null;
    button.focus({preventScroll:true});
    window.scrollBy?.(0,button.getBoundingClientRect().top-target.top);
  },[reading,pending,page,data,offset]);
  const story = detour ?? reading?.deck[reading.pos-reading.start];
  const pos = reading?.pos ?? 0;
  useEffect(()=>{
    const restore=window.setTimeout(()=>{
      setToday(kstTodayStr());
      try {
        const saved=JSON.parse(window.sessionStorage.getItem('memory-archive-v1')??'null');
        if (saved) {
          if (Number.isInteger(saved.chosenYear) && saved.chosenYear>=1960 && saved.chosenYear<=2099) setChosenYear(saved.chosenYear);
          if (typeof saved.filterYear==='string' && /^(\d{4}|undated)$/.test(saved.filterYear)) setFilterYear(saved.filterYear);
          if (typeof saved.section==='string') setSection(saved.section);
          if (Array.isArray(saved.topics)) setPicked(saved.topics.filter((t:unknown)=>typeof t==='string').slice(0,50));
          if (Number.isInteger(saved.searchYear) && saved.searchYear>=1960 && saved.searchYear<=2099) setSearchYear(saved.searchYear);
          if (Number.isInteger(saved.page) && saved.page>=0 && saved.page<1000000) setPage(saved.page);
          setDense(saved.dense===true);
        }
      } catch { /* Storage is optional. */ }
      setLoaded(true);
    },0);
    return ()=>{window.clearTimeout(restore);turnRequest.current?.abort();};
  },[]);
  // 공유받은 주소(?card=)로 들어오면 그 카드를 바로 연다.
  useEffect(()=>{
    const url=new URL(window.location.href);
    const key=url.searchParams.get('card');
    if (!key) return;
    const controller=new AbortController();
    loadRelated(key,controller.signal).then(({card})=>{
      if (controller.signal.aborted) return;
      url.searchParams.delete('card');
      window.history.replaceState(window.history.state,'',url);
      setReading({deck:[card],pos:0,start:0,count:1,feature:true});
      if (!dialog.current?.open) dialog.current?.showModal();
    }).catch(()=>{ /* 없는 카드면 목록을 보여 준다. */ });
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    more.current=false;
  },[picked,searchYear,filterYear,section]);
  const listQuery = useMemo(()=>{
    const search=new URLSearchParams({year:filterYear,section,page:String(page+1)});
    if (searchYear) search.set('near',String(searchYear));
    for (const topic of picked) search.append('topic',topic);
    return search.toString();
  },[picked,searchYear,filterYear,section,page]);
  const params=listQuery+'&focus='+focusYear+'&day='+day;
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
        if (picked.some(t=>!result.topics.includes(t))) setPicked(picked.filter(t=>result.topics.includes(t)));
        if (section && !result.sections.includes(section) && !(section==='시안' && result.previewCount)) setSection('');
        if (filterYear && (filterYear==='undated' ? !result.undated : !result.years[filterYear])) setFilterYear('');
        if (page>0 && !result.items.length) setPage(Math.max(0,Math.ceil(result.total/PAGE_SIZE)-1));
        const append=more.current;
        more.current=false;
        // 위쪽 연도만 바뀌었으면 아래 목록은 보던 그대로 둔다.
        const same=shownList.current===listQuery;
        shownList.current=listQuery;
        setData(old=>same && old.total===result.total ? {...result,items:old.items,page:old.page} : append && old.page+1===result.page && result.items.length && old.total===result.total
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
          shownList.current='';
          setData(fallback(new URLSearchParams(params)));
        }
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    },0);
    return ()=>{clearTimeout(timer); controller.abort();};
  },[loaded,params,listQuery,page,picked,filterYear,section,retry]);
  useEffect(()=>{
    if (!loaded) return;
    try {
      window.sessionStorage.setItem('memory-archive-v1',JSON.stringify({
        chosenYear,filterYear,section,topics:picked,searchYear,page,dense
      }));
    } catch { /* Storage is optional. */ }
  },[loaded,chosenYear,filterYear,section,picked,searchYear,page,dense]);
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
  const available=availableYears(years);
  const ago=focusYear===thisYear ? '' : (thisYear-focusYear)+'년 전 ';
  // 날짜가 바뀌어 새로 불러오는 동안에는 앞의 카드를 흐리게 남겨 둔다.
  const settling=data.day!==day;
  const picture=sources.get(focusYear);
  const open = (feature:boolean,i:number) => {
    if (pending) return;
    const start=feature?0:offset;
    if (!feature) openedAt.current=grid.current?.querySelectorAll<HTMLElement>('[data-card]')[i]?.getBoundingClientRect().top ?? 0;
    setReading({deck:feature?featured:visible,pos:start+i,start,count:feature?data.featureCount:total,feature});
    setTurnError(false);
    if (!dialog.current?.open) dialog.current?.showModal();
  };
  const turn = async(step:number)=>{
    if (detour) {
      if (step<0) setDetour(null);
      return;
    }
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
  // 일반 클릭은 기존 팝업을 유지하고 새 탭과 링크 복사는 카드 원문 주소를 쓴다.
  const readCard = (feature: boolean, index: number) => (event: React.MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    open(feature, index);
  };
  const lastYear = available[available.length-1];
  return <main className={s.page} id="main-content">
    <MemoryNav current="memories" />
    <div className={s.wrap}>
      <div className={s.mast}>
        <h1>그때 그 시절</h1>
        <span>1960 — {lastYear}</span>
      </div>
      <section id="journey" aria-label="그해 오늘">
        <div className={s.spread}>
          <div className={s.lead}>
            <Image unoptimized fill loading="eager" key={focusYear}
              src={picture ? sceneImage(focusYear) : '/timemachine/living-room.webp'} alt={picture ? picture.title + ' · AI 시대 풍경' : ''} />
            <DayLead key={day} day={day} label={ago+'오늘'}/>
          </div>
          <div className={s.features} aria-busy={settling}>
            <div className={s.featureHead}>
              <h2 aria-live="polite">{settling || featured[0]?.dateISO===day ? ago+'오늘' : !data.exact ? '가까운 해의 기록' : ago ? ago+'이맘때' : '최근'}</h2>
              {/* 20년 전을 고르면 기본값으로 돌린다. 해가 바뀌어도 '20년 전 오늘'을 따라간다. */}
              <YearPicker years={available} value={focusYear} onYear={year=>setChosenYear(year===dayYear ? null : year)}/>
            </div>
            {featured.slice(0,2).map((card,i)=>
              <a href={cardPath(card)} className={s.feature} key={cardImage(card)} onClick={readCard(true,i)}>
                <Image unoptimized width={140} height={175} alt={cardAlt(card)} src={thumbnail(cardImage(card))}/>
                <span><time dateTime={card.dateISO}>{card.dateISO.replaceAll('-', '. ')}</time>
                  <strong>{card.title}</strong>
                  <small>카드 읽기 <ArrowUpRight size={15}/></small></span>
              </a>)}
          </div>
        </div>
      </section>
      <section aria-label="그 시절 카드 뉴스" id="memory-cards" className={s.archive}>
        <div className={s.toolbar}>
          <h2>그 시절 카드 뉴스</h2>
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
        <div className={s.topicBar}>
          <div className={s.tabs} role="group" aria-label="주제 선택">
            {['전체',...topics].map((name,i)=><button key={name} aria-pressed={i ? picked.includes(name) : !picked.length}
              onClick={()=>{setPicked(i?[name]:[]);if(!i) setSearchYear(null);setPage(0);}}>{name}</button>)}
          </div>
          <button className={s.filter} aria-expanded={filtering} onClick={()=>setFiltering(!filtering)}>
            <Pencil size={14}/> {filtering?'필터 닫기':'필터'}</button>
        </div>
        {filtering && <div className={s.filters}>
          <CardFilter topics={topics} picked={picked} searchYear={searchYear} onCancel={()=>setFiltering(false)}
            onApply={(names,year)=>{setPicked(names);setSearchYear(year);setFiltering(false);goPage(0);}}/>
        </div>}
        <div className={s.summary}>
          <Link href="/timemachine/cards">연도별 카드뉴스 <ArrowRight size={14}/></Link>
          {(filterYear || searchYear) && <span>{filterYear==='undated'?'비교 자료':filterYear?filterYear+'년 기사':searchYear+'년과 가까운 순서'}</span>}
          {previewCount>0 && <a href="http://127.0.0.1:3245/" target="_blank" rel="noreferrer">비공개 미리보기 · 우선 검토 425장 <ArrowUpRight size={14}/></a>}
          <div role="group" aria-label="보기 방식">
            <button aria-label="크게 보기" aria-pressed={!dense} onClick={()=>setDense(false)}><LayoutGrid size={18}/></button>
            <button aria-label="작게 보기" aria-pressed={dense} onClick={()=>setDense(true)}><Grid3X3 size={18}/></button>
          </div>
        </div>
        {error && <p role="alert">목록을 가져오지 못해 기본 카드만 표시합니다. <button onClick={()=>setRetry(n=>n+1)}>다시 시도</button></p>}
        {!pending && !matches.length && <p className={s.empty}>조건에 맞는 카드가 없습니다. 연도나 필터를 바꿔 보세요.</p>}
        <div ref={grid} className={s.posters} aria-busy={pending} data-dense={dense}>
          {visible.map((c,i)=>
            <a data-card href={cardPath(c)} key={cardImage(c)} onClick={readCard(false,i)}>
              <span className={s.print}><Image unoptimized width={400} height={500} src={thumbnail(cardImage(c))} alt={cardAlt(c)}/></span>
              <small>{c.dateISO.replaceAll('-','. ') || '비교 자료'}{c.status && <em>{c.status}</em>}</small>
              <strong>{c.title}</strong>
            </a>)}
        </div>
        {moreError && <p role="alert">다음 카드를 불러오지 못했습니다. 더 보기를 다시 눌러 주세요.</p>}
        <div ref={pager}>
          {pageCount>1 && !mobile && <Pager label="카드 페이지" page={page} count={pageCount} disabled={pending} onChange={goPage} />}
          {mobile && pageCount>1 && <div className={s.more}>
            {offset>0 && <button disabled={pending} onClick={()=>goPage(0)}>처음부터 보기</button>}
            {page+1<pageCount && <button disabled={pending} onClick={()=>{setMoreError(false);more.current=true;setPage(page+1);}}>
              {pending?'불러오는 중…':Math.min(PAGE_SIZE,total-(page+1)*PAGE_SIZE)+'장 더 보기'}
            </button>}
            <span aria-live="polite">{offset+1}–{offset+visible.length} / {total.toLocaleString('ko-KR')}장</span>
          </div>}
        </div>
      </section>
      <section aria-label="그 시절 이야기" id="collections" className={s.archive}>
        <div className={s.toolbar}><h2>그 시절 이야기</h2></div>
        <div className={`${memoryRootClass} ${s.collections}`}><MemoryCollections /></div>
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
      setDetour(null);
      setReading(null);
    }}>
      <div>{detour ? <button onClick={()=>setDetour(null)}><ArrowLeft/>보던 카드로</button> : <><button disabled={!pos || turning} onClick={()=>turn(-1)} aria-label="이전 카드"><ArrowLeft/></button>
        <span aria-live="polite">{pos+1} / {reading?.count}</span>
        <button disabled={turning || pos+1>=(reading?.count??0)} onClick={()=>turn(1)} aria-label="다음 카드"><ArrowRight/></button></>}
        <button className={s.close} onClick={()=>dialog.current?.close()} aria-label="닫기"><X/></button></div>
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
        onClickCapture={e=>{if (Date.now()<blockClick.current) {e.preventDefault();e.stopPropagation();}}}>
        <aside><h2>{story.title}</h2>
        <CardTools key={'tools-'+cardKey(story)} card={story}/>
        <div className={s.actions}>
          {story.id && <a href={'https://www.bigkinds.or.kr/v2/news/newsDetailView.do?newsId=02100311.'+story.id} target="_blank" rel="noreferrer">기사 원문 ↗</a>}
          {story.dateISO && <a href={issue(story.dateISO)} target="_blank" rel="noreferrer">{story.dateISO} 신문 ↗</a>}
        </div>
        {story.text && <p>{story.text}</p>}
        <CardRelated key={cardKey(story)} card={story} load={loadRelated} onOpen={setDetour}/>
        <small className={s.credit}>서울경제 기사·지면 기반 AI 삽화{story.status && ' · '+story.status}</small></aside>
        <button className={s.picture} aria-label="그림 크게 보기" onClick={()=>zoom.current?.showModal()}><Image loading="eager" unoptimized src={cardImage(story)} alt={cardAlt(story)} width={700} height={875}/></button>
      </article>}
    </dialog>
    <dialog className={s.zoom} ref={zoom} aria-label="그림 크게 보기" onClick={()=>zoom.current?.close()}>
      <button aria-label="닫기"><X/></button>
      {story && <Image unoptimized src={cardImage(story)} alt={cardAlt(story)} width={1024} height={1280}/>}
    </dialog>
  </main>;
}
