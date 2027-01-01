'use client';
import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';

// PNG 내보내기 — 화면과 같은 DOM 노드를 html-to-image로 찍는다(스펙 §2.5). "보이는 것 = 저장되는 것".
// html-to-image는 SVG foreignObject 경로라 iOS Safari에서 폰트·이미지에 약하다. 실패하면 호출하는 쪽이 Canvas 2D로 내려간다.

/** 노드를 width×height PNG Blob으로. 폰트가 준비된 뒤에 찍어야 대체 글꼴로 찍히지 않는다. */
export async function nodeToBlob(node: HTMLElement, width: number, height: number): Promise<Blob> {
  await document.fonts.ready;
  const dataUrl = await toPng(node, { pixelRatio: 1, cacheBust: true, width, height, backgroundColor: '#f4f0e7' });
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  if (blob.size < 2000) throw new Error('빈 이미지');
  return blob;
}

/**
 * Blob을 미리 만들어 둔다 — 공유 창은 버튼을 누른 순간에 열어야 해서(브라우저의 사용자 동작 제한) 누를 때 만들면 늦다.
 * key가 바뀔 때마다 다시 만들고 null이면 만들지 않는다. make가 null을 돌려주면 준비되지 않은 것으로 본다.
 */
export function useRenderedBlob(key: string | null, make: () => Promise<Blob | null>) {
  const blob = useRef<Blob | null>(null);
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const makeRef = useRef(make);
  useEffect(() => { makeRef.current = make; });

  useEffect(() => {
    if (!key) return;
    let active = true;
    blob.current = null;
    // 화면이 다 그려진 다음 프레임에 찍는다.
    const frame = requestAnimationFrame(() => {
      void makeRef.current().then(made => { if (active && made) { blob.current = made; setReadyKey(key); } }).catch(() => undefined);
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [key]);

  return { blob, ready: key !== null && readyKey === key };
}
