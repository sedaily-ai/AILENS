'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, ChevronLeft, ChevronRight, ChevronDown, Network, List } from 'lucide-react';
import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { categoryForDataLabel } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import type { ReadingItem } from './readingQueue';
import { useReadingRelay } from './ReadingRelay';
import { nextPaths } from './storyDesign';
import { NextPaths } from './NextPaths';
import './readingQueue.css';

type Open = (event: MouseEvent<HTMLAnchorElement>, item: ReadingItem) => void;

function Artwork({card, wide}: {card: ReadingItem; wide?: boolean}) {
  const [failed,setFailed] = useState(false);
  return (
    <span className="rq-art" aria-hidden>
      {card.photo && !failed
        ? <Image src={card.photo} alt="" fill sizes={wide ? '(max-width: 640px) 80vw, 334px' : '98px'} onError={() => setFailed(true)} />
        : <span className="rq-type">LENS</span>}
    </span>
  );
}

function Related({items,open}: {items: ReadingItem[]; open: Open}) {
  const row = useRef<HTMLDivElement>(null);
  const [edges,setEdges] = useState({start:true,end:false});
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    function update() {
      if (!el) return;
      const start = el.scrollLeft <= 2;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      setEdges(old => old.start === start && old.end === end ? old : {start,end});
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    el.addEventListener('scroll', update, {passive:true});
    update();
    return () => {observer?.disconnect(); el.removeEventListener('scroll',update);};
  }, []);
  function move(direction:number) {
    const el = row.current;
    if (!el || el.children.length < 2) return;
    const step = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    el.scrollBy({left:direction * step,behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }
  return (
    <section aria-labelledby="rq-more" data-own-swipe>
      <div className="rq-heading">
        <h2 id="rq-more">이어서 읽기</h2>
        {!(edges.start && edges.end) && <div className="rq-move">
          <button type="button" disabled={edges.start} aria-label="앞쪽 추천 보기" onClick={()=>move(-1)}><ChevronLeft size={19}/></button>
          <button type="button" disabled={edges.end} aria-label="뒤쪽 추천 보기" onClick={()=>move(1)}><ChevronRight size={19}/></button>
        </div>}
      </div>
      <div className="rq-rail" ref={row}>
        {items.map(card => (
          <Link className="rq-feature" href={card.href} prefetch={false} key={card.id} onClick={event=>open(event,card)}>
            <Artwork card={card} wide />
            <span className="rq-caption"><strong>{card.title}</strong>
              <span>
                <span className="rq-topic">{card.label}</span>
                {card.label !== card.category && <span>{card.category} · </span>}
                {card.date.slice(0,5)}
                <ArrowUpRight size={21} aria-hidden/>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ScanTitle({title}: {title: string}) {
  const parts = title.split(/(\d[\d,]*(?:\.\d+)?(?:%p?|배|조|억|만|건|년|명|GW|원|달러)(?:\s?원)?)/g);
  return <strong>{parts.map((part, i) => i % 2 ? <em key={i}>{part}</em> : part)}</strong>;
}

// 분야별로만 연결한다. 주제의 유사도나 인과관계를 추정하지 않는다.
function LetterMap({items, open}: {items: ReadingItem[]; open: Open}) {
  const groups = new Map<string, ReadingItem[]>();
  for (const card of items) {
    const group = groups.get(card.category) ?? [];
    group.push(card);
    groups.set(card.category, group);
  }
  return <div className="rq-map">
    {Array.from(groups, ([category, cards]) => (
      <section className="rq-cluster" key={category} aria-label={category}>
        <h3>{category}</h3>
        <div className="rq-branches">
          {cards.map(card => (
            <Link key={card.id} className="rq-node" href={card.href} prefetch={false} onClick={event=>open(event,card)}>
              <Artwork card={card}/>
              <span className="rq-node-text">
                <span className="rq-time">{card.date}</span>
                <ScanTitle title={card.title}/>
              </span>
            </Link>
          ))}
        </div>
      </section>
    ))}
  </div>;
}

function Latest({items,open}:{items:ReadingItem[];open: Open}) {
  const [map,setMap] = useState(false);
  const [filter,setFilter] = useState('');
  const choices = [...new Set(items.map(card => card.category))];
  const list = filter ? items.filter(card=>card.category===filter) : items.slice(0,12);
  const entries = list.map(card=>(
    <Link className="rq-story" key={card.id} href={card.href} prefetch={false} onClick={event=>open(event,card)}>
      <span><span className="rq-meta"><b>{card.category}</b>{card.date}</span><strong>{card.title}</strong></span>
      <Artwork card={card}/>
    </Link>
  ));
  const limit = map || filter ? 8 : 4;
  return (
    <section id="letter-map" className="rq-fresh" aria-labelledby="rq-latest">
      <div className="rq-heading">
        <h2 id="rq-latest">최신 레터</h2>
        <div className="rq-toggle" role="group" aria-label="최신 레터 보기 방식">
          <button type="button" aria-pressed={map} onClick={()=>setMap(true)}><Network size={16}/>분야별</button>
          <button type="button" aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>시간순</button>
        </div>
        <Link href="/lens" className="rq-all">전체 보기 <ArrowRight size={16} aria-hidden/></Link>
      </div>
      {choices.length > 1 && <div data-own-swipe className="rq-options" role="group" aria-label="최신 레터 분야">
        {['', ...choices].map(label=>(
          <button key={label} type="button" aria-pressed={filter===label} onClick={()=>{
            setFilter(label);
            trackEvent('article_latest_filter',{category:label || 'all'});
          }}>{label || '전체'}</button>
        ))}
      </div>}
      {map ? <LetterMap items={list.slice(0,8)} open={open}/> : <div className="rq-list">{entries.slice(0,limit)}</div>}
      {entries.length>limit && <details className="rq-extra" key={filter + String(map)}>
        <summary><span>레터 {entries.length-limit}편 더 보기</span><span>접기</span><ChevronDown size={17}/></summary>
        <div className="rq-list">{entries.slice(limit)}</div>
      </details>}
    </section>
  );
}

export function ReadingQueue({lens,related,latest}: {lens:CmsLens;related:ReadingItem[];latest:ReadingItem[]}) {
  const category = categoryForDataLabel(lens.category);
  const paths = nextPaths(related,latest,category?.label || lens.category);
  const {append,stream} = useReadingRelay(lens.id);
  const select = (section:string): Open => (event,item) => {
    void append(event,item);
    trackEvent('article_recommendation_click',{
    article_id:lens.id,to_article_id:item.id,category:item.category,section,
    });
  };
  return (
    <div className="rq">
      <NextPaths paths={paths} open={select('paths')}/>
      {related.length > 1 && <details className="rq-extra rq-archive">
        <summary><span>관련 레터 모아보기</span><span>접기</span><ChevronDown size={17}/></summary>
        <Related items={related} open={select('related')}/>
      </details>}
      {latest.length>0 && <Latest items={latest} open={select('latest')}/>}
      {category && <nav className="rq-tags" aria-label="기사 태그">
        <Link href={`/${category.slug}`}>#{category.label}</Link>
        {lens.subcategory && <Link href={`/${category.slug}?sub=${encodeURIComponent(lens.subcategory)}`}>#{lens.subcategory}</Link>}
      </nav>}
      {stream}
    </div>
  );
}
