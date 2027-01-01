'use client';

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { kstTodayStr } from '@/shared/lib/date/date';

const SEEN_KEY = 'lens-logo-intro';
const PHRASE = '하나의 기사를 네 가지 방식으로';
const FONT = "900 24px 'Noto Serif KR'"; // 문구의 한글 글꼴(Header의 .hdr-line과 같게). 폭을 재기 전에 받아 둔다.
const GAP = 10; // 동그라미와 문구 사이
const TUCK = 5; // 자간 때문에 상자 밖으로 삐져나온 글자 끝까지 숨기는 여유
const RUN = 2.6; // 굴러오는 거리(동그라미 지름의 배수). PC에서는 메뉴의 '산업' 위쯤에서 나타난다.
const EDGE = 16; // 화면 가장자리에 남길 여백
/** 장면마다 걸리는 시간(ms). 모두 더해 4.2초쯤이다. */
const STEP = { fade: 140, roll: 850, swallow: 380, open: 440, hold: 1600, close: 360, back: 420 };
const TOTAL = Object.values(STEP).reduce((a, b) => a + b, 0);

/** 한 장면이 끝났을 때의 자리. ball은 동그라미, word는 LENS, line은 문구의 가로 위치(px)다. */
type Scene = { ms: number; ease: string; ball: number; word: number; line: number };

/**
 * 헤더 맨 위의 LENS 제호. intro를 켜면(홈) 하루 한 번 동그라미가 굴러와 LENS를 삼키고 소개 문구를 꺼냈다가 되돌린다.
 * 끝난 뒤에는 마우스를 올리면 다시 볼 수 있다. transform과 clip-path만 바꾸므로 메뉴와 본문의 자리는 움직이지 않는다.
 */
export function LensMast({ intro = false }: { intro?: boolean }) {
  const ball = useRef<HTMLImageElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const running = useRef<Animation[]>([]);

  const stop = useCallback(() => {
    running.current.forEach((a) => a.cancel());
    running.current = [];
  }, []);

  const play = useCallback((): boolean => {
    const b = ball.current, w = word.current, l = line.current;
    if (!b || !w || !l || running.current.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const view = document.documentElement.clientWidth;
    const ballBox = b.getBoundingClientRect(), wordBox = w.getBoundingClientRect();
    const size = ballBox.width, center = ballBox.left + size / 2;
    // 좁은 화면에서 문구가 잘리면 들어갈 만큼 글자를 줄인다.
    l.style.fontSize = '';
    const room = view - EDGE * 2 - size - GAP;
    if (l.offsetWidth > room) l.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(l).fontSize) * room / l.offsetWidth * 10) / 10}px`;
    const lineBox = l.getBoundingClientRect();

    const away = -Math.min(size * RUN, ballBox.left); // 굴러오기 시작하는 자리
    const touch = wordBox.left - ballBox.right; // LENS에 닿는 자리
    const open = (view - size - GAP - lineBox.width) / 2 - ballBox.left; // 동그라미와 문구를 함께 가운데로
    // 글자를 동그라미 한가운데 뒤로 다 밀어 넣은 자리
    const wordIn = (at: number) => center + at - wordBox.right - TUCK;
    const lineIn = (at: number) => center + at - lineBox.right - TUCK;
    const lineOut = open + ballBox.right + GAP - lineBox.left;

    const scenes: Scene[] = [
      { ms: 0, ease: 'cubic-bezier(.3,.1,.3,1)', ball: away, word: 0, line: lineIn(away) },
      { ms: STEP.roll, ease: 'cubic-bezier(.5,0,.8,.6)', ball: touch, word: 0, line: lineIn(touch) },
      { ms: STEP.swallow, ease: 'cubic-bezier(.2,.7,.2,1)', ball: touch, word: wordIn(touch), line: lineIn(touch) },
      { ms: STEP.open, ease: 'linear', ball: open, word: wordIn(open), line: lineOut },
      { ms: STEP.hold, ease: 'cubic-bezier(.5,0,.8,.5)', ball: open, word: wordIn(open), line: lineOut },
      { ms: STEP.close, ease: 'cubic-bezier(.2,.7,.2,1)', ball: touch, word: wordIn(touch), line: lineIn(touch) },
      { ms: STEP.back, ease: 'linear', ball: 0, word: 0, line: lineIn(0) },
    ];
    let at = 0;
    const span = TOTAL - STEP.fade;
    const steps = scenes.map((scene) => { at += scene.ms; return { ...scene, offset: Math.min(1, at / span) }; });
    // 구른 거리만큼만 돈다: 각도(라디안) = 거리 / 반지름. 같은 속도 곡선을 쓰므로 굴러가는 내내 맞는다.
    const roll = steps.map((k) => ({ offset: k.offset, easing: k.ease, transform: `translateX(${k.ball}px) rotate(${k.ball / (size / 2)}rad)` }));
    // 글자는 동그라미 한가운데보다 왼쪽이 보이지 않게 잘라, 동그라미 속으로 드나드는 것처럼 보인다.
    const slide = (left: number, key: 'word' | 'line') => steps.map((k) => ({
      offset: k.offset, easing: k.ease, transform: `translateX(${k[key]}px)`,
      clipPath: `inset(-20px -20px -20px ${center + k.ball - left - k[key]}px)`,
    }));
    const timing = { duration: span, delay: STEP.fade };
    const all = [
      // 제자리에서 옅어졌다가 시작하는 자리에서 다시 나타난다.
      b.animate([{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], { duration: STEP.fade * 2 }),
      b.animate(roll, timing),
      w.animate(slide(wordBox.left, 'word'), timing),
      l.animate(slide(lineBox.left, 'line'), timing),
      l.animate([{ visibility: 'visible' }, { visibility: 'visible' }], timing),
    ];
    running.current = all;
    all[1].onfinish = () => { running.current = []; };
    return true;
  }, []);

  // 홈에 처음 들어온 날에만 저절로 튼다. 보이지 않는 탭에서는 볼 때까지 기다린다.
  useEffect(() => {
    if (!intro) return;
    let timer = 0;
    let alive = true;
    const seen = () => { try { return localStorage.getItem(SEEN_KEY) === kstTodayStr(); } catch { return true; } };
    const start = () => {
      if (document.hidden || seen()) return;
      void document.fonts.load(FONT, PHRASE).catch(() => {}).then(() => {
        if (!alive) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (seen() || !play()) return;
          try { localStorage.setItem(SEEN_KEY, kstTodayStr()); } catch { /* 저장이 막히면 위의 seen이 재생을 막는다 */ }
        }, 500);
      });
    };
    // 창 폭이 바뀌면 재어 둔 자리가 맞지 않아 바로 끝낸다.
    let width = window.innerWidth;
    const resized = () => { if (window.innerWidth !== width) { width = window.innerWidth; stop(); } };
    start();
    document.addEventListener('visibilitychange', start);
    window.addEventListener('resize', resized);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', start);
      window.removeEventListener('resize', resized);
      stop();
    };
  }, [intro, play, stop]);

  return (
    <Link href="/" onPointerEnter={intro ? (e) => { if (e.pointerType === 'mouse') play(); } : undefined}>
      {/* 브라우저 탭 아이콘(파비콘)과 같은 그림 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ball} src="/icon.svg" alt="" width={64} height={64} draggable={false} className="hdr-favicon" />
      <span ref={word} className="hdr-wordmark">LENS</span>
      {intro && <span ref={line} aria-hidden className="hdr-line">{PHRASE}</span>}
    </Link>
  );
}
