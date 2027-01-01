'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sourceUrl, type Guide, type ResultItem } from '../data/yearEndTax';
import s from './yearEndTaxStory.module.css';

interface ViewProps { guide: Guide; items: ResultItem[] }

/** 같은 결과를 대사 한 줄씩으로 푼다. 웹툰·팟캐스트·영상이 공유한다. */
function lineOf(it: ResultItem): string { return `${it.title}. ${it.fact}.`; }

export function ReadView({ guide, items }: ViewProps) {
  return (
    <>
      <div className={s.talk}>
        <span className={s.face}><Image src={guide.illustration} alt={guide.name} width={96} height={96} /></span>
        <p className={s.bubble}>{guide.say.result(items.length)}</p>
      </div>
      {items.length === 0 ? (
        <p className={s.empty}>입력하신 조건에서는 올해 새로 늘어난 공제 항목이 없어요. 기존 공제는 간소화 서비스에서 확인하세요.</p>
      ) : (
        <ol className={s.list}>
          {items.map((it, i) => (
            <li key={it.id} className={s.item}>
              <span className={s.num}>{i + 1}</span>
              <div>
                <h3>{it.title}</h3>
                <p className={s.fact}>{it.fact}</p>
                <blockquote className={s.quote}>
                  <span className={s.tag}>기자가 쓴 사실</span>
                  {it.quote}
                  <a href={sourceUrl(it.source)} target="_blank" rel="noreferrer">서울경제 원문 보기 ↗</a>
                </blockquote>
                {it.note && <p className={s.note}>{it.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export function WebtoonView({ guide, items }: ViewProps) {
  const rail = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const total = items.length + 2;
  const go = (d: number) => {
    const el = rail.current; if (!el) return;
    el.scrollBy({ left: d * el.clientWidth, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = rail.current; if (!el) return;
    setIdx(Math.round(el.scrollLeft / el.clientWidth));
  };
  return (
    <div className={s.toon}>
      <div className={s.rail} ref={rail} onScroll={onScroll}>
        <section className={s.cut}>
          <span className={s.face}><Image src={guide.illustration} alt={guide.name} width={96} height={96} /></span>
          <p className={s.cutBubble}>{guide.say.result(items.length)}</p>
          <small className={s.cutHint}>옆으로 넘겨 보세요 →</small>
        </section>
        {items.map((it, i) => (
          <section key={it.id} className={s.cut}>
            <span className={s.cutNum}>{i + 1}</span>
            <p className={s.cutTitle}>{it.title}</p>
            <p className={s.cutFact}>{it.fact}</p>
            <a className={s.cutSrc} href={sourceUrl(it.source)} target="_blank" rel="noreferrer">기자가 쓴 사실 · 서울경제 원문 ↗</a>
          </section>
        ))}
        <section className={s.cut}>
          <span className={s.face}><Image src={guide.illustration} alt={guide.name} width={96} height={96} /></span>
          <p className={s.cutBubble}>내 세액은 간소화 서비스(1월 15일 개통)에서 꼭 확인하세요!</p>
        </section>
      </div>
      <div className={s.railNav}>
        <button className={s.ghost} onClick={() => go(-1)} disabled={idx === 0} aria-label="이전 컷">←</button>
        <span>{idx + 1} / {total}</span>
        <button className={s.ghost} onClick={() => go(1)} disabled={idx >= total - 1} aria-label="다음 컷">→</button>
      </div>
    </div>
  );
}

const LINE_MS = 3600;

export function PodcastView({ guide, items }: ViewProps) {
  const lines = [guide.say.result(items.length), ...items.map(lineOf), '내 세액은 간소화 서비스에서 꼭 확인하세요.'];
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (cur >= lines.length - 1) { setPlaying(false); setCur(0); } else setCur(cur + 1);
    }, LINE_MS);
    return () => clearTimeout(t);
  }, [playing, cur, lines.length]);
  const pct = Math.round(((cur + (playing ? 1 : 0)) / lines.length) * 100);
  const mins = Math.max(1, Math.round((lines.length * LINE_MS) / 60000));
  return (
    <div className={s.pod}>
      <div className={s.podHead}>
        <span className={s.face}><Image src={guide.illustration} alt={guide.name} width={96} height={96} /></span>
        <div><b>{guide.name}의 연말정산 브리핑</b><small>약 {mins}분 · 음성은 시안이라 자막만 재생돼요</small></div>
      </div>
      <div className={s.podBar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
      <div className={s.podCtl}>
        <button className={s.ghost} onClick={() => setCur(Math.max(0, cur - 1))} aria-label="이전 문장">⏮</button>
        <button className={s.go} onClick={() => setPlaying(!playing)}>{playing ? '일시정지' : '재생'}</button>
        <button className={s.ghost} onClick={() => setCur(Math.min(lines.length - 1, cur + 1))} aria-label="다음 문장">⏭</button>
      </div>
      <ol className={s.script}>
        {lines.map((l, i) => <li key={i} data-on={i === cur || undefined} onClick={() => setCur(i)}>{l}</li>)}
      </ol>
    </div>
  );
}

const SLIDE_MS = 3200;

export function VideoView({ guide, items }: ViewProps) {
  const slides = [
    { big: guide.say.result(items.length), small: '' },
    ...items.map((it) => ({ big: it.fact, small: it.title })),
    { big: '내 세액은 1월 15일 간소화 서비스에서!', small: '' },
  ];
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advance = useCallback(() => setCur((c) => (c + 1) % slides.length), [slides.length]);
  useEffect(() => {
    if (paused) return;
    timer.current = setTimeout(advance, SLIDE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [cur, paused, advance]);
  const sl = slides[cur];
  return (
    <div className={s.vid}>
      <div className={s.vidStage} onClick={() => setPaused(!paused)}>
        <div className={s.vidBars}>
          {slides.map((_, i) => <i key={i} data-done={i < cur || undefined} data-now={i === cur || undefined} style={i === cur && !paused ? { animationDuration: `${SLIDE_MS}ms` } : undefined} />)}
        </div>
        <span className={s.vidFace}><Image src={guide.illustration} alt="" width={96} height={96} /></span>
        {sl.small && <p className={s.vidSmall}>{sl.small}</p>}
        <p className={s.vidBig}>{sl.big}</p>
        <small className={s.vidHint}>{paused ? '눌러서 다시 재생' : '눌러서 멈추기'}</small>
      </div>
      <div className={s.railNav}>
        <button className={s.ghost} onClick={() => setCur((cur + slides.length - 1) % slides.length)} aria-label="이전">←</button>
        <span>{cur + 1} / {slides.length}</span>
        <button className={s.ghost} onClick={advance} aria-label="다음">→</button>
      </div>
    </div>
  );
}
