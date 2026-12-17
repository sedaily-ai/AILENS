'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { REGIONS, TEMPLATE_SIZE, TEMPLATE_URL, type Region } from './lib/templateSlots';
import styles from './templateStage.module.css';

/**
 * 템플릿 무대 — 빈 템플릿(1344×756)을 배경으로 깔고 children(슬롯에 얹은 DOM 텍스트·사진)을 같은 좌표계에서 그린다(스펙 §2.5).
 * 글자는 모두 논리 크기(템플릿 픽셀)로 쓰고, 화면에서는 transform: scale()로 줄여 보여 주기만 한다.
 * region은 템플릿에서 보여 줄 영역(1면 / 영수증 / 둘 다). fixedScale을 주면 크기를 고정한다(내보내기용으로 화면 밖에 올릴 때).
 */
export function TemplateStage({ region, fixedScale, children }: { region: Region; fixedScale?: number; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const r = REGIONS[region];

  useEffect(() => {
    if (fixedScale) return;
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [fixedScale]);

  const scale = fixedScale ?? (width ? width / r.w : 0);
  return <div ref={frame} className={styles.frame} data-ready={scale > 0 || undefined}
    style={fixedScale ? { width: r.w * fixedScale, height: r.h * fixedScale } : { aspectRatio: `${r.w} / ${r.h}` }}>
    <div className={styles.canvas} style={{
      width: TEMPLATE_SIZE.width, height: TEMPLATE_SIZE.height, backgroundImage: `url(${TEMPLATE_URL})`,
      transform: `translate(${-r.x * scale}px, ${-r.y * scale}px) scale(${scale})`,
    }}>{children}</div>
  </div>;
}
