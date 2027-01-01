'use client';

import { useEffect } from 'react';
import { mountToday } from '../today';

export function SavedFish() {
  useEffect(() => {
    const controller = new AbortController();
    mountToday(document, controller.signal);
    return () => controller.abort();
  }, []);
  return null;
}
