import Image from 'next/image';
import { ArrowDown, Compass, Layers, Clock3 } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { ReadingItem } from './readingQueue';
import type { nextPaths } from './storyDesign';

export function NextPaths({paths, open}: {
  paths: ReturnType<typeof nextPaths>;
  open: (event:MouseEvent<HTMLAnchorElement>,card:ReadingItem)=>void;
}) {
  if (!paths.length) return null;
  return <nav className="lens-paths" aria-label="다음 레터 선택">
    <h2>어디로 이어갈까요?</h2>
    <div className="path-fan">
      {paths.map(({card,reason})=>{
        const Icon = reason === '다른 분야' ? Compass : reason === '최신 소식' ? Clock3 : Layers;
        return <a key={card.id} href={card.href} onClick={event=>open(event,card)}>
          <span className="path-art">{card.photo && <Image src={card.photo} alt="" fill sizes="(max-width:640px) 94px, 230px"/>}</span>
          <span className="path-info">
            <span className="path-reason"><Icon size={16} aria-hidden/>{reason}</span>
            <strong>{card.title}</strong>
            <span className="path-meta">{card.category} · {card.date.slice(0,5)}<ArrowDown size={17} aria-hidden/></span>
          </span>
        </a>;
      })}
    </div>
  </nav>;
}
