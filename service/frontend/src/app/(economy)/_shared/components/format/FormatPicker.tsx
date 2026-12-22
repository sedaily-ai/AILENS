'use client';

import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, MutableRefObject } from 'react';
import { lensFormatFor, lensPerspectiveFor, lensPanelId, lensTabId } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { FormatCover } from './FormatCover';
import { formatAmount } from './lensSamples';

export function FormatPicker({
  lens,
  lenses,
  active,
  mediaDur,
  select,
  onTabKeyDown,
  tabRefs,
}: {
  lens: CmsLens;
  lenses: CmsLens['lenses'];
  active: number;
  /** 실제 오디오·영상 길이(초). loadedmetadata에서만 채운다. */
  mediaDur: Record<number, number>;
  select: (i: number) => void;
  onTabKeyDown: (e: ReactKeyboardEvent, i: number) => void;
  tabRefs: MutableRefObject<(HTMLButtonElement | null)[]>;
}) {
  const count = lenses?.length ?? 0;
  const activeP = lensPerspectiveFor(lenses?.[active], active);

  return (
    <div className="fmt-bar">
      <div
        role="tablist"
        aria-label="이 뉴스를 볼 형식"
        aria-orientation="horizontal"
        className="fmt-row"
        style={
          {
            '--n': count,
            '--ai': active,
            '--c': activeP.color,
            '--t': activeP.tint,
          } as CSSProperties
        }
      >
        {/* 슬라이딩 인디케이터 — 탭 뒤에서 형식 색으로 물들며 움직여 이동 거리와 현재 형식을 함께 나타낸다.
            정보는 이름·분량 텍스트가 전달하고 이건 관계만 나타내므로 aria에서 감춘다. */}
        <span className="fmt-thumb" aria-hidden />
        {(lenses ?? []).map((l, i) => {
          const p = lensPerspectiveFor(l, i);
          const on = i === active;
          const amt = formatAmount(lens, i, mediaDur[i]);
          return (
            <button
              key={i}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={lensTabId(i)}
              aria-selected={on}
              aria-controls={lensPanelId(i)}
              tabIndex={on ? 0 : -1}
              onClick={() => select(i)}
              onKeyDown={(e) => onTabKeyDown(e, i)}
              className="fmt"
              // 분량 텍스트가 "⋯"이나 "8컷"처럼 짧은 기호·단위라 그대로 읽으면 뜻이 통하지 않는다. 이름과 분량을 붙여 한 문장으로 읽어준다.
              aria-label={`${p.short}, ${amt.spoken}`}
            >
              <FormatCover item={l} format={lensFormatFor(l,i)} photo={lens.photo_image_url} />
              <span className="fmt-name">{p.short}</span>
              <span className="fmt-amt">{amt.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
