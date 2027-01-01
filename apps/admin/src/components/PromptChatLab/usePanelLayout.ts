"use client";

import { useEffect, useRef, useState } from "react";

/** 텍스트와 웹툰 편집기에서 같은 크기 제한을 사용한다. */
export function usePanelLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsPanelWidth, setSettingsPanelWidth] = useState(640);
  const [productionHeight, setProductionHeight] = useState(360);
  const productionCardRef = useRef<HTMLDivElement>(null);
  const [productionCardHeight, setProductionCardHeight] = useState(0);

  // 접힌 카드의 실제 높이에 맞춰 테스트 추가 버튼을 고정한다.
  useEffect(() => {
    const el = productionCardRef.current;
    if (!el) return;
    const measure = () => setProductionCardHeight(el.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // 중첩된 details가 열리고 닫힐 때도 즉시 다시 측정한다.
    el.addEventListener("toggle", measure, true);
    return () => {
      observer.disconnect();
      el.removeEventListener("toggle", measure, true);
    };
  }, []);

  const stopDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDrag.current?.(), []);

  const startDrag = (event: React.MouseEvent, onMove: (move: MouseEvent) => void) => {
    event.preventDefault();
    stopDrag.current?.();
    const stop = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", stop);
      window.removeEventListener("blur", stop);
      stopDrag.current = null;
    };
    stopDrag.current = stop;
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", stop);
    window.addEventListener("blur", stop);
  };

  const handleSettingsPanelResizeStart = (event: React.MouseEvent) => {
    const start = event.clientX;
    startDrag(event, move => {
      setSettingsPanelWidth(Math.min(900, Math.max(320, settingsPanelWidth + start - move.clientX)));
    });
  };

  const handleProductionResizeStart = (event: React.MouseEvent) => {
    const start = event.clientY;
    startDrag(event, move => {
      setProductionHeight(Math.min(720, Math.max(120, productionHeight + move.clientY - start)));
    });
  };

  return {
    sidebarCollapsed, setSidebarCollapsed, settingsPanelWidth, handleSettingsPanelResizeStart,
    productionHeight, productionCardRef, productionCardHeight, handleProductionResizeStart,
  };
}
