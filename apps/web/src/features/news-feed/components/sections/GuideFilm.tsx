'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Captions, ChevronLeft, ChevronRight, Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import s from './GuideFilm.module.css';

/** 이어서 트는 순서. length는 파일을 받기 전에 보여 줄 전체 길이(초). */
const FILMS = [
  { id: 'guide', label: 'LENS 소개 영상, 같은 뉴스도 내 방식대로', length: 47 },
  { id: 'time', label: '그때 그 시절 소개 영상, 언제로 떠날까요', length: 33 },
];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/**
 * 홈 지면 아래쪽의 소개 영상. LENS 영상과 그때 그 시절 영상을 번갈아 계속 틀고, 양옆 화살표로도 넘긴다.
 * 화면에 들어오기 전에는 파일을 받지도 틀지도 않는다. 들어오면 소리 없이 저절로 재생되고, 벗어나면 멈춘다.
 */
export function GuideFilm() {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLTrackElement>(null);
  /** 사용자가 직접 멈춘 뒤에는 다시 저절로 재생하지 않는다. */
  const held = useRef(false);
  const inView = useRef(false);
  const [index, setIndex] = useState(0);
  const film = FILMS[index];
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(FILMS[0].length);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) held.current = true;
    el.muted = true;
    const observer = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting;
      if (!entry.isIntersecting) el.pause();
      else if (!held.current) el.play().catch(() => { /* 자동 재생을 막은 브라우저에서는 재생 버튼으로 시작한다 */ });
    }, { threshold: 0.4 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    el.track.mode = captions ? 'showing' : 'hidden';
    // 아래 조작 막대에 가리지 않게 자막을 위로 올린다.
    const lift = () => { for (const cue of Array.from(el.track.cues ?? [])) (cue as VTTCue).line = -4; };
    lift();
    el.addEventListener('load', lift);
    return () => el.removeEventListener('load', lift);
  }, [captions, index]);

  /** 같은 재생기에서 파일만 바꾼다. 소리·자막·전체 화면 상태가 그대로 이어진다. */
  function show(next: number) {
    held.current = false;
    setIndex(next);
    setTime(0);
    setLength(FILMS[next].length);
  }
  // 파일이 바뀐 뒤에 이어서 튼다. 처음 화면은 위의 관찰자가 튼다.
  const shown = useRef(0);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    if (inView.current) video.current?.play().catch(() => {});
  }, [index]);

  function toggle() {
    const el = video.current;
    if (!el) return;
    held.current = !el.paused;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  }
  function toggleSound() {
    const el = video.current;
    if (!el) return;
    el.muted = !el.muted;
  }
  function expand() {
    if (document.fullscreenElement) { void document.exitFullscreen(); return; }
    if (box.current?.requestFullscreen) { void box.current.requestFullscreen(); return; }
    // 아이폰은 영상 자체만 전체 화면으로 열 수 있다.
    (video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  }

  return (
    <div ref={box} className={s.film} role="group" aria-label="소개 영상">
      <video
        ref={video} src={`/films/${film.id}.mp4`} poster={`/films/${film.id}-preview.webp`} muted playsInline preload="none"
        aria-label={film.label}
        onClick={toggle}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => show((index + 1) % FILMS.length)}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); }}
      >
        <track key={film.id} ref={track} kind="captions" src={`/films/${film.id}-ko.vtt`} srcLang="ko" label="한국어" />
      </video>
      <button type="button" className={`${s.turn} ${s.prev}`} onClick={() => show((index + FILMS.length - 1) % FILMS.length)} aria-label="이전 영상"><ChevronLeft size={22} aria-hidden /></button>
      <button type="button" className={`${s.turn} ${s.next}`} onClick={() => show((index + 1) % FILMS.length)} aria-label="다음 영상"><ChevronRight size={22} aria-hidden /></button>
      <span className={s.count}><span className="sr-only">영상 {FILMS.length}개 중 {index + 1}번째, {film.label}</span><span aria-hidden>{index + 1} / {FILMS.length}</span></span>
      <div className={s.bar}>
        <button type="button" onClick={toggle} aria-label={playing ? '일시정지' : '재생'}>
          {playing ? <Pause size={16} aria-hidden /> : <Play size={16} fill="currentColor" aria-hidden />}
        </button>
        <span className={s.time}>{clock(time)} / {clock(length)}</span>
        <button type="button" onClick={() => setCaptions(!captions)} aria-label="자막" aria-pressed={captions}><Captions size={18} aria-hidden /></button>
        <button type="button" onClick={toggleSound} aria-label={muted ? '소리 켜기' : '소리 끄기'}>
          {muted ? <VolumeX size={17} aria-hidden /> : <Volume2 size={17} aria-hidden />}
        </button>
        <button type="button" onClick={expand} aria-label="전체 화면"><Maximize size={16} aria-hidden /></button>
        <input
          type="range" min={0} max={length} step={0.1} value={Math.min(time, length)}
          aria-label="재생 위치" aria-valuetext={`${clock(time)} / ${clock(length)}`}
          style={{ '--played': `${Math.min(100, time / length * 100)}%` } as CSSProperties}
          onChange={(e) => {
            const next = Number(e.target.value);
            setTime(next);
            if (video.current) video.current.currentTime = next;
          }}
        />
      </div>
    </div>
  );
}
