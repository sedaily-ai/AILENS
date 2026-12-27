'use client';

import Script from 'next/script';
import { useRef } from 'react';
import { yenArticle } from './yenPlacement';

type CardWindow = Window & {
  MyLensCard?: { mount(options: {articleId: string; target: HTMLElement}): Promise<HTMLElement | undefined> };
};

export function YenExchangeCard() {
  const slot = useRef<HTMLDivElement>(null);
  const mount = async () => {
    const target = slot.current;
    if (!target) return;
    const card = await (window as CardWindow).MyLensCard?.mount({articleId: yenArticle, target});
    if (card && target.isConnected) target.closest('aside')?.removeAttribute('hidden');
  };
  return (
    <aside hidden id="yen-20093161" aria-label="기사 속 환율과 엔화 환전"
      style={{margin:'28px 0',paddingTop:20,borderTop:'2px solid #15314f',lineHeight:1.65,color:'#15314f',wordBreak:'keep-all'}}>
      <strong style={{fontSize:14}}>기사 당시 · 2026.09.20 보도</strong>
      <div style={{margin:'4px 0 18px',fontSize:17}}>기사에서 158엔대에서 156엔대로 내린 환율은 1달러당 엔화 값입니다.</div>
      <div style={{fontSize:14,fontWeight:700}}>현재 실측 · 한국은행 최근 고시 기준</div>
      <div style={{fontSize:18,marginTop:4}}>원화로 바꾸면 100엔은 얼마일까요? 여행에 쓸 금액을 골라 보세요.</div>
      <div ref={slot}/>
      <Script src="https://my.sedaily.ai/embed/lens-card.js" onReady={() => { void mount().catch(() => undefined); }}/>
    </aside>
  );
}
