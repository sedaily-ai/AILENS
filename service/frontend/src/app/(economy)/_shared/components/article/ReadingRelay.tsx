'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { LetterReadingBody } from '../format/LetterReadingBody';
import { parseLetterBlocks } from '../format/lensBlocks';
import { loadRelay } from './loadRelay';
import type { ReadingItem } from './readingQueue';

type Entry = {card: ReadingItem; data: NonNullable<Awaited<ReturnType<typeof loadRelay>>>};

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
  const letter = lens.lenses[0];
  const blocks = parseLetterBlocks(letter.paragraphs?.length ? letter.paragraphs : letter.bullets, {headline:lens.headline});
  return <>
    <div className="relay-meta">{card.category} · {card.date}<a href={card.href}>기사 페이지 <ArrowUpRight size={16}/></a></div>
    <h2>{card.title}</h2>
    {card.photo && <div className="relay-art"><Image src={card.photo} alt="" fill sizes="(max-width:752px) 100vw,696px"/></div>}
    <LetterReadingBody relay lens={lens} l={letter} on={false} letterBlocks={blocks} isNewFormat/>
    <div className="relay-meta">AI 재구성{lens.source_url && <a target="_blank" rel="noopener noreferrer" href={lens.source_url}>서울경제 원문 ↗</a>}</div>
  </>;
}

export function useReadingRelay(root: string) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [pending, setPending] = useState<ReadingItem>();
  const [failed, setFailed] = useState<ReadingItem>();
  const busy = useRef(false);
  const tail = useRef<HTMLDivElement>(null);
  const jump = useRef(false);
  const returnPositions = useRef(new Map<string, number>());
  useEffect(() => {
    function restore() {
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
    const sync = () => main?.toggleAttribute('data-in-relay', marker.getBoundingClientRect().top < 100);
    sync();
    window.addEventListener('scroll',sync,{passive:true});
    if (jump.current) {
      jump.current = false;
      showEntry(entries.length, returnPositions.current);
    }
    return () => {
      main?.removeAttribute('data-in-relay');
      window.removeEventListener('scroll',sync);
    };
  },[entries]);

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
    const origin = window.scrollY;
    const url = location.href;
    try {
      const data = await loadRelay(card.id,[root,...entries.map(entry => entry.card.id)]);
      if (!data) { setFailed(card); return; }
      jump.current = location.href === url && Math.abs(origin - window.scrollY) < 160;
      setEntries(old => [...old,{card,data}]);
      trackEvent('article_relay_open',{article_id:card.id,depth:entries.length});
    } catch {
      setFailed(card);
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }

  const seen = new Set(entries.map(entry=>entry.card.id));
  const stream = <div ref={tail} className="relay-stream" data-own-swipe>
    {entries.map((entry,i) => (
      <section className="relay-entry" tabIndex={-1} id={'relay-' + (i+1)} key={entry.card.id}>
        <RelayBody entry={entry}/>
        <nav aria-label="다음 레터 선택">
          <strong>계속 읽기</strong>
          {entry.data.picks.filter(card=>!seen.has(card.id)).map(card=>(
            <a href={card.href} key={card.id} onClick={event=>append(event,card)}>
              <span>{card.category}</span>{card.title}<ArrowDown size={17}/>
            </a>
          ))}
          <a href="#letter-map">최신 레터로 돌아가기 ↑</a>
        </nav>
      </section>
    ))}
    {(pending || failed) && <div className="relay-status" role="status">
      {pending ? '다음 레터를 불러오는 중…' : failed && <a href={failed.href}>불러오지 못했어요. 기사 페이지에서 읽기 ↗</a>}
    </div>}
  </div>;
  return {append,stream};
}
