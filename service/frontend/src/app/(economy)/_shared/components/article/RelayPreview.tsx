import Image from 'next/image';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { parseLetterBlocks } from '../format/lensBlocks';
import { renderInline } from '../format/renderInline';
import type { loadRelay } from './loadRelay';
import type { ReadingItem } from './readingQueue';

export type Prepare = (id: string) => ReturnType<typeof loadRelay>;

export function RelayPreview({card,prepare,open}: {
  card: ReadingItem;
  prepare: Prepare;
  open: (event: MouseEvent<HTMLAnchorElement>, card: ReadingItem) => void;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const [lead,setLead] = useState<string | null>(null);
  useEffect(()=>{
    const el = link.current;
    if (!el || !window.IntersectionObserver) return;
    let active = true;
    const observer = new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void prepare(card.id).then(data=>{
        if (!active) return;
        if (!data) {setLead('');return;}
        const letter = data.lens.lenses[0];
        const blocks = parseLetterBlocks(letter.paragraphs?.length ? letter.paragraphs : letter.bullets, {headline:data.lens.headline});
        const lines: string[] = [];
        for (const block of blocks) {
          if (block.type === 'lead' || block.type === 'p') lines.push(block.text);
          if (lines.length >= 2 || (lines.length && block.type === 'sub')) break;
        }
        setLead(lines.join(' '));
      });
    },{rootMargin:'240px 0px'});
    observer.observe(el);
    return ()=>{active=false;observer.disconnect();};
  },[card.id,prepare]);

  return <a className="relay-preview" ref={link} href={card.href} onClick={event=>open(event,card)}
    aria-label={card.title+' · 아래로 펼쳐 읽기'}>
    <span className="preview-meta"><b>{card.label}</b>{card.label !== card.category && ` · ${card.category}`} · {card.date.slice(0,5)}</span>
    <strong className="preview-title">{card.title}</strong>
    {card.photo && <span className="relay-art"><Image src={card.photo} alt="" fill sizes="(max-width:752px) 100vw,696px"/></span>}
    {lead !== '' && <span className="preview-lead" aria-hidden="true">{lead ? renderInline(lead,[]) : <span className="preview-loading"/>}</span>}
    <span className="preview-action">펼쳐서 계속 읽기 <ChevronDown size={18} aria-hidden/></span>
  </a>;
}
