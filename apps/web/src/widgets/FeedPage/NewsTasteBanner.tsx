'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { X } from 'lucide-react';
import { lensPath } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { Mascot } from '@/features/onboarding';
import b from './HomeBanner.module.css';
import s from './NewsTasteBanner.module.css';

// 설문은 배너를 눌렀을 때만 내려받는다.
const HomeIntro = dynamic(() => import('./HomeIntro').then((m) => m.HomeIntro), { ssr: false });

function TasteDialog({ top, onClose }: { top: CmsLens | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => { dialog.close(); document.body.style.overflow = overflow; };
  }, []);
  return createPortal(
    <dialog ref={ref} className={s.dialog} aria-labelledby="news-taste-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className={s.sheet}>
        <header>
          <h2 id="news-taste-title">나에게 어떤 뉴스가 어울릴까?</h2>
          <button type="button" aria-label="닫기" onClick={onClose}><X size={21} aria-hidden /></button>
        </header>
        <HomeIntro pollOnly top={top} formatHref={top ? (i) => `${lensPath(top)}?v=${i + 1}` : undefined} />
      </div>
    </dialog>, document.body,
  );
}

/** 홈 영상 옆 배너 — 누르면 뉴스 습관 설문이 팝업으로 열린다. top은 설문 결과에서 권할 오늘의 1면 기사. */
export function NewsTasteBanner({ top }: { top: CmsLens | null }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={`${b.banner} ${b.arctic}`} aria-haspopup="dialog" onClick={() => { setOpen(true); trackEvent('home_taste_banner', {}); }}>
        <Image src="/mascot/scene-arctic.svg" alt="" fill unoptimized className={b.scene} />
      <span className={b.penguin} aria-hidden><Mascot name="magnifier" height={92} breathe={false} /></span>
      <span className={b.text}>나에게 어떤 뉴스가 어울릴까?</span>
    </button>
    {open && <TasteDialog top={top} onClose={() => setOpen(false)} />}
  </>;
}
