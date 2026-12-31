'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { stripMarks } from '@ailens/domain';
import { Marked } from '@/shared/ui/article/Marked';
import { isPenguinEpisode } from '@/shared/ui/media/PenguinQuiz';
import { lensFormatFor, lensTabId } from '@/shared/constants/lensPerspectives';

const total = 3;

export function InlineWebtoon({ lens, start = 0, relayHref }: { lens: CmsLens; start?: number; relayHref?: string }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{x: number; left: number; index: number} | null>(null);
  const tab = lens.lenses?.findIndex((item, i) => lensFormatFor(item, i) === 'webtoon') ?? -1;
  const cuts = lens.lenses?.[tab]?.images;
  if (!cuts || cuts.length - start < total) return null;

  const episode = cuts.length === 8 && isPenguinEpisode(cuts[0].penguin) ? cuts[0].penguin : null;

  function go(i: number) {
    const el = track.current;
    if (!el) return;
    const child = el.children[Math.min(total - 1, Math.max(0, i))] as HTMLElement;
    el.scrollTo({left: child.offsetLeft - (el.clientWidth - child.offsetWidth) / 2});
  }

  return (
    <details data-own-swipe open id={relayHref ? undefined : "toon-preview"} className="cut-sample">
      <summary>{episode ? '펭귄의 경제 실험실 · 3컷 미리보기' : '웹툰으로 3컷 미리보기'} <ChevronDown size={17} aria-hidden/></summary>
      <div className="cut-tools">
        {relayHref ? <a className="open-cuts" href={relayHref + '?format=webtoon'}>
          전체 {cuts.length}컷 보기 <ChevronRight size={17}/></a> :
        <button className="open-cuts" type="button" onClick={() => {
          const target = document.getElementById(lensTabId(tab));
          target?.click();
          target?.focus({preventScroll:true});
        }}>전체 {cuts.length}컷 보기 <ChevronRight size={17}/></button>}
      </div>
      <div className="cut-track" ref={track} tabIndex={0} role="group" aria-label="웹툰 미리보기 컷, 좌우 방향키로 이동"
        onKeyDown={e => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          e.stopPropagation();
          e.preventDefault();
          go(index + (e.key === 'ArrowRight' ? 1 : -1));
        }}
        onScroll={({currentTarget: el}) => {
          const step = (el.scrollWidth - el.clientWidth) / (total - 1);
          if (step) setIndex(Math.max(0, Math.min(total - 1, Math.round(el.scrollLeft / step))));
        }}
        onPointerDown={e => {
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          const el = e.currentTarget;
          drag.current = {x: e.clientX, left: el.scrollLeft, index};
          el.setPointerCapture(e.pointerId);
          el.dataset.dragging = 'true';
        }}
        onPointerMove={e => {
          if (drag.current) e.currentTarget.scrollLeft = drag.current.left + drag.current.x - e.clientX;
        }}
        onLostPointerCapture={e => {
          const from = drag.current;
          if (!from) return;
          drag.current = null;
          delete e.currentTarget.dataset.dragging;
          const delta = from.x - e.clientX;
          if (Math.abs(delta) > 30) go(from.index + Math.sign(delta));
          else {
            const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cut]');
            go(Number(hit?.dataset.cut ?? from.index));
          }
        }}
      >
        {cuts.slice(start, start + total).map((cut, i) => {
          const [speaker, line] = cut.caption?.split('　', 2) ?? [];
          return <div key={i} data-cut={i} className="cut-panel" aria-current={i === index}
            onClick={e => { if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch') go(i); }}>
            <div className="cut-art">
              <Image src={cut.url} alt={cut.text_caption || line ? '' : stripMarks(cut.caption ?? '')} draggable={false} fill sizes="(max-width: 639px) 78vw, 490px" />
            </div>
            {cut.caption && (cut.text_caption || line) && <div className="cut-copy">{line && <b>{stripMarks(speaker)}</b>}<Marked text={line || cut.caption} /></div>}
          </div>;
        })}
      </div>
      <div className="cut-nav">
        <button type="button" disabled={!index} aria-label="이전 컷" onClick={() => go(index - 1)}><ChevronLeft size={22}/></button>
        <span aria-hidden="true">{[0,1,2].map(i => <i key={i} data-active={i === index}/>)}</span>
        <span aria-live="polite" className="sr-only">미리보기 {total}컷 중 {index + 1}번째</span>
        <button type="button" disabled={index === total - 1} aria-label="다음 컷" onClick={() => go(index + 1)}><ChevronRight size={22}/></button>
      </div>
    </details>
  );
}
