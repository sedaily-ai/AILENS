'use client';

import Script from 'next/script';
import { useRef } from 'react';
import type { MyLensEntry } from './myLensPlacement';

type CardWindow = Window & {
  MyLensCard?: { mount(options: {articleId: string; target: HTMLElement}): Promise<(HTMLElement & {card?: {id: string}}) | null> };
};

export function MyLensArticleCard({entry}: {entry: MyLensEntry}) {
  const slot = useRef<HTMLDivElement>(null);
  const mount = async () => {
    const target = slot.current;
    if (!target) return;
    const card = await (window as CardWindow).MyLensCard?.mount({articleId: entry.slug, target});
    if (card?.card?.id === entry.card && card.getAttribute('article') === entry.articleId && target.isConnected) target.closest('aside')?.removeAttribute('hidden');
  };
  return (
    <aside hidden id={entry.anchorId} aria-label={entry.label}
      style={{margin:'28px 0',paddingTop:20,borderTop:'2px solid #15314f',lineHeight:1.65,color:'#15314f',wordBreak:'keep-all'}}>
      {entry.context && <>
        <strong style={{fontSize:14}}>기사 당시 · {entry.slug.slice(0,10).replaceAll('-', '.')} 보도</strong>
        <div style={{margin:'4px 0 18px',fontSize:17}}>{entry.context}</div>
      </>}
      <div style={{fontSize:14,fontWeight:700}}>{entry.basis}</div>
      <div style={{fontSize:18,marginTop:4}}>{entry.question}</div>
      <div ref={slot}/>
      <Script src="https://my.sedaily.ai/embed/lens-card.js" onReady={() => { void mount().catch(() => undefined); }}/>
    </aside>
  );
}
