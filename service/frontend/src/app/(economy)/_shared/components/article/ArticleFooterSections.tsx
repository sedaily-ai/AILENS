'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { categoryForDataLabel } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import type { ReadingItem } from './readingQueue';
import './readingQueue.css';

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

function Related({items,open}: {items: ReadingItem[]; open: (item:ReadingItem)=>void}) {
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
          <Link className="rq-feature" href={card.href} prefetch={false} key={card.id} onClick={()=>open(card)}>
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

function Latest({items,open}:{items:ReadingItem[];open:(item:ReadingItem)=>void}) {
  const [filter,setFilter] = useState('');
  const choices = [...new Set(items.map(card => card.category))];
  const list = filter ? items.filter(card=>card.category===filter) : items.slice(0,12);
  const entries = list.map(card=>(
    <Link className="rq-story" key={card.id} href={card.href} prefetch={false} onClick={()=>open(card)}>
      <span><span className="rq-meta"><b>{card.category}</b>{card.date}</span><strong>{card.title}</strong></span>
      <Artwork card={card}/>
    </Link>
  ));
  return (
    <section className="rq-fresh" aria-labelledby="rq-latest">
      <div className="rq-heading">
        <h2 id="rq-latest">최신 레터</h2>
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
      <div className="rq-list">{entries.slice(0,4)}</div>
      {entries.length>4 && <details className="rq-extra" key={filter}>
        <summary><span>레터 {entries.length-4}편 더 보기</span><span>접기</span><ChevronDown size={17}/></summary>
        <div className="rq-list">{entries.slice(4)}</div>
      </details>}
    </section>
  );
}

export function ReadingQueue({lens,related,latest}: {lens:CmsLens;related:ReadingItem[];latest:ReadingItem[]}) {
  const category = categoryForDataLabel(lens.category);
  const select = (section:string) => (item:ReadingItem) => trackEvent('article_recommendation_click',{
    article_id:lens.id,to_article_id:item.id,category:item.category,section,
  });
  return (
    <div className="rq">
      {category && <nav className="rq-tags" aria-label="기사 태그">
        <Link href={`/${category.slug}`}>#{category.label}</Link>
        {lens.subcategory && <Link href={`/${category.slug}?sub=${encodeURIComponent(lens.subcategory)}`}>#{lens.subcategory}</Link>}
      </nav>}
      {related.length>0 && <Related items={related} open={select('related')}/>}
      {latest.length>0 && <Latest items={latest} open={select('latest')}/>}
    </div>
  );
}
