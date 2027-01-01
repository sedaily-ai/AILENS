'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

const ANIMATED = new Set(['mincheol', 'haeun', 'junseo', 'soyul']);

type Props = {
  editorId: string;
  src: string;
  large?: boolean;
  active?: boolean;
  size?: number;
  className?: string;
  style?: CSSProperties;
};

// 홈 지면, 질문창, 말투 선택에서 같은 에디터의 WebP를 공유한다.
// 서버 HTML과 모션을 줄인 환경에서는 기존 프로필 주소를 그대로 사용한다.
export function EditorPortrait({ editorId, src, large, active = true, size, className, style }: Props) {
  const ref = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState<string>();
  const motion = ANIMATED.has(editorId) ? `/characters/motion/${editorId}${large ? '' : '-small'}.webp` : undefined;
  const playing = active && visible && motion && failed !== motion;

  useEffect(() => {
    const image = ref.current;
    if (!image || !motion || !('IntersectionObserver' in window)) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const sync = () => setVisible(inView && !reduced.matches && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(image);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [motion]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref} src={playing ? motion : src} alt="" draggable={false}
      width={size} height={size} className={className} style={style}
      decoding="async" loading="lazy" onError={playing ? () => setFailed(motion) : undefined}
    />
  );
}
