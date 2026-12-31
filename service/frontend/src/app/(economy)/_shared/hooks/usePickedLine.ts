import { useEffect, type RefObject } from 'react';
import { findLine, pickedLineOf } from '@/shared/lib/content/pickedLine';

const NAME = 'picked-line';

/** 에디터 톡에서 고른 문장(#line=…)으로 내려가 연한 색을 칠한다. 문장을 못 찾으면 기사 처음을 그대로 보인다. */
export function usePickedLine(root: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    if (!on) return;
    let marked: HTMLElement | null = null;
    let timers: number[] = [];
    let touched = false;
    const stop = () => { touched = true; };
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
      marked?.removeAttribute('data-picked');
      marked = null;
      if ('highlights' in CSS) CSS.highlights.delete(NAME);
    };
    const show = () => {
      clear();
      const line = pickedLineOf(window.location.hash);
      const range = line && root.current ? findLine(root.current, line) : null;
      if (!range) return;
      if ('highlights' in CSS) CSS.highlights.set(NAME, new Highlight(range));
      else {
        // 문장만 칠하지 못하는 오래된 브라우저는 그 문단을 칠한다.
        marked = range.startContainer.parentElement?.closest<HTMLElement>('p, li, blockquote') ?? null;
        marked?.setAttribute('data-picked', '');
      }
      const go = () => {
        if (touched) return;
        const top = range.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.32;
        window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
      };
      // 위쪽 사진이 늦게 들어와 자리가 밀리면 다시 맞춘다. 독자가 먼저 움직였으면 그대로 둔다.
      touched = false;
      timers = [0, 350, 1200].map((ms) => window.setTimeout(go, ms));
    };
    show();
    window.addEventListener('hashchange', show);
    const moves = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    moves.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    return () => {
      clear();
      window.removeEventListener('hashchange', show);
      moves.forEach((name) => window.removeEventListener(name, stop));
    };
  }, [root, on]);
}
