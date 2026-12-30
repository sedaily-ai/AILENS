'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { letterFeature } from './letterFeatures';
import { NextPaths } from './NextPaths';
import { ArrowUpRight } from 'lucide-react';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { LetterReadingBody } from '../format/LetterReadingBody';
import { parseLetterBlocks } from '../format/lensBlocks';
import { loadRelay } from './loadRelay';
import type { ReadingItem } from './readingQueue';

type Entry = {card: ReadingItem; data: NonNullable<Awaited<ReturnType<typeof loadRelay>>>};

/** 이어 읽는 글 가운데 지금 화면에서 읽는 글. 처음 연 기사를 읽는 중이면 null. */
export type OnReading = (story: {id: string; title: string} | null) => void;

function showEntry(index: number, positions: Map<string, number>) {
  const target = document.getElementById('relay-' + index);
  if (!target) return;
  if (location.hash !== '#' + target.id) {
    positions.set(location.hash, window.scrollY);
    history.pushState(null, '', '#' + target.id);
  }
  target.focus({preventScroll:true});
  target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
}

function RelayBody({entry}: {entry: Entry}) {
  const {card, data: {lens}} = entry;
  const feature = letterFeature(lens);
  const letter = lens.lenses[0];
  const blocks = parseLetterBlocks(letter.paragraphs?.length ? letter.paragraphs : letter.bullets, {headline:lens.headline});
  return <>
    <div className="relay-meta">{card.category} · {card.date}<a href={card.href}>기사 페이지 <ArrowUpRight size={16}/></a></div>
    <h2>{card.title}</h2>
    {card.photo && <div className="relay-art"><Image src={card.photo} alt="" fill sizes="(max-width:752px) 100vw,696px"/></div>}
    <LetterReadingBody relay relayHref={card.href} graphic={feature?.graphic} sampleStart={feature?.sampleStart} lens={lens} l={letter} on={false} letterBlocks={blocks} isNewFormat/>
    <div className="relay-meta">AI 재구성{lens.source_url && <a target="_blank" rel="noopener noreferrer" href={lens.source_url}>서울경제 원문 ↗</a>}</div>
  </>;
}

export function useReadingRelay(root: string, onReading?: OnReading) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [pending, setPending] = useState<ReadingItem>();
  const [failed, setFailed] = useState<ReadingItem>();
  const busy = useRef(false);
  const [expanded,setExpanded] = useState<string[]>([]);
  const warm = useRef<{id:string; request:ReturnType<typeof loadRelay>} | null>(null);
  const prepare = useCallback((id:string) => {
    const existing = entries.find(entry=>entry.card.id === id);
    if (existing) return Promise.resolve(existing.data);
    if (warm.current?.id === id) return warm.current.request;
    const request = loadRelay(id,[root,...entries.map(entry=>entry.card.id)]).catch(()=>null);
    warm.current = {id,request};
    return request;
  },[entries,root]);
  const tail = useRef<HTMLDivElement>(null);
  const jump = useRef(false);
  const returnPositions = useRef(new Map<string, number>());
  useEffect(() => {
    function restore() {
      const depth = Number(location.hash.match(/^#relay-(\d+)$/)?.[1] ?? 0);
      setExpanded(old=>old.slice(0,depth));
      const top = returnPositions.current.get(location.hash);
      if (top !== undefined) requestAnimationFrame(() => window.scrollTo({top,behavior:'instant'}));
    }
    window.addEventListener('popstate',restore);
    return () => window.removeEventListener('popstate',restore);
  }, []);
  useEffect(() => {
    const marker = tail.current;
    if (!marker || !entries.length) return;
    const main = marker.closest('main');
    const header = document.querySelector<HTMLElement>('.hdr-paper');
    let reading = -1;
    const sync = () => {
      main?.toggleAttribute('data-in-relay', marker.getBoundingClientRect().top < (header?.offsetHeight ?? 57) + 43);
      // 화면 위에서 40% 지점을 지난 마지막 글을 읽는 중으로 본다.
      const now = entries.findLastIndex((_,i) => (document.getElementById('relay-' + (i+1))?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * .4);
      if (now === reading) return;
      reading = now;
      onReading?.(now < 0 ? null : {id: entries[now].card.id, title: entries[now].card.title});
    };
    sync();
    window.addEventListener('scroll',sync,{passive:true});
    if (jump.current) {
      jump.current = false;
      showEntry(entries.length, returnPositions.current);
    }
    return () => {
      main?.removeAttribute('data-in-relay');
      onReading?.(null);
      window.removeEventListener('scroll',sync);
    };
  },[entries,onReading]);

  async function append(event: MouseEvent<HTMLAnchorElement>, card: ReadingItem) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (busy.current) return;
    const prior = entries.findIndex(entry => entry.card.id === card.id);
    if (prior !== -1) {
      showEntry(prior + 1, returnPositions.current);
      return;
    }
    busy.current = true;
    setFailed(undefined);
    setPending(card);
    const preview = event.currentTarget.classList.contains('relay-preview');
    const parent = event.currentTarget.closest('.relay-entry');
    const source = parent ? Number(parent.id.slice('relay-'.length)) : 0;
    const origin = window.scrollY;
    const url = location.href;
    try {
      const data = await prepare(card.id);
      warm.current = null;
      if (!data) { setFailed(card); return; }
      jump.current = location.href === url && Math.abs(origin - window.scrollY) < 160;
      const expandedId = preview && jump.current ? card.id : '';
      if (expandedId) setExpanded(old=>{
        const next = old.slice();
        next[source] = expandedId;
        return next;
      });
      setEntries(old => [...old,{card,data}]);
      trackEvent('article_relay_open',{article_id:card.id,depth:entries.length});
    } catch {
      setFailed(card);
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }

  const stream = <div ref={tail} className="relay-stream" data-own-swipe>
    {entries.map((entry,i) => (
      <section className="relay-entry" tabIndex={-1} id={'relay-' + (i+1)} key={entry.card.id}>
        <RelayBody entry={entry}/>
        <NextPaths prepare={prepare} expanded={expanded[i+1] || ''} articleId={entry.card.id} card={entry.data.next} open={append}/>
      </section>
    ))}
    {(pending || failed) && <div className="relay-status" role="status">
      {pending ? '다음 레터를 불러오는 중…' : failed && <a href={failed.href}>불러오지 못했어요. 기사 페이지에서 읽기 ↗</a>}
    </div>}
  </div>;
  return {append,stream,prepare,expanded:expanded[0] || ''};
}
