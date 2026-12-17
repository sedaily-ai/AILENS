import { useEffect, useRef, useState } from 'react';
import { canvasBlob, loadImageFonts } from './receiptImage';

/**
 * 이미지를 미리 그려 둔다. 공유 창은 버튼을 누른 순간에 열어야 하므로(브라우저의 사용자 동작 제한) 누를 때 그리면 늦다.
 * key가 바뀔 때마다 다시 그리고, null이면 그리지 않는다. 글꼴이 도착하면 한 번만 그리므로 fontSample에 들어갈 글자를 넘긴다.
 */
export function useRenderedImage(key: string | null, draw: (canvas: HTMLCanvasElement) => void | Promise<void>, fontSample: string) {
  const blob = useRef<Blob | null>(null);
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; });

  useEffect(() => {
    if (!key) return;
    let active = true;
    blob.current = null;
    const canvas = document.createElement('canvas');
    void (async () => {
      await loadImageFonts(fontSample);
      if (!active) return;
      await drawRef.current(canvas);
      if (!active) return;
      const made = await canvasBlob(canvas);
      if (active && made) { blob.current = made; setReadyKey(key); }
    })();
    return () => { active = false; };
  }, [key, fontSample]);

  return { blob, ready: key !== null && readyKey === key };
}
