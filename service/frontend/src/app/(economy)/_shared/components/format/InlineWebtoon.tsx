'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { lensFormatFor, lensTabId } from '@/shared/constants/lensPerspectives';

export function InlineWebtoon({ lens, start = 0 }: { lens: CmsLens; start?: number }) {
  const [index, setIndex] = useState(0);
  const tab = lens.lenses?.findIndex((item, i) => lensFormatFor(item, i) === 'webtoon') ?? -1;
  const cuts = lens.lenses?.[tab]?.images;
  const cut = cuts?.[start + index];
  if (!cut || !cuts || cuts.length - start < 3) return null;
  const [speaker, line] = cut.caption?.split('　', 2) ?? [];
  const total = Math.min(cuts.length, 3);
  return (
    <aside className="cut-sample" aria-label="웹툰 미리보기">
      <div className="cut-art">
        <Image src={cut.url} alt={cut.text_caption ? '' : cut.caption || '웹툰 미리보기'} fill sizes="(max-width: 639px) 90vw, 320px" />
      </div>
      <div className="cut-copy">
        <div className="cut-tools">
          <strong>웹툰 미리보기</strong>
          <button type="button" disabled={!index} aria-label="이전 컷" onClick={() => setIndex(index-1)}><ChevronLeft size={19}/></button>
          <span>{index+1} / {total}</span>
          <button type="button" disabled={index+1 === total} aria-label="다음 컷" onClick={() => setIndex(index+1)}><ChevronRight size={19}/></button>
        </div>
        <p aria-live="polite">{line && <b>{speaker}</b>}{line || cut.caption}</p>
        <button className="open-cuts" type="button" onClick={() => {
          const target = document.getElementById(lensTabId(tab));
          target?.click();
          target?.focus({preventScroll:true});
        }}>전체 {cuts.length}컷 보기 ↗</button>
      </div>
    </aside>
  );
}
