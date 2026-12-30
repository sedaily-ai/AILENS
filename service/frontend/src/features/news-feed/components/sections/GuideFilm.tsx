'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Captions, Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import s from './GuideFilm.module.css';

const LENGTH = 47; // 파일을 받기 전에 보여 줄 전체 길이(초)
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** 홈 지면 맨 위의 LENS 소개 영상. 화면에 보일 때 소리 없이 저절로 재생되고, 벗어나면 멈춘다. */
export function GuideFilm() {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLTrackElement>(null);
  /** 사용자가 직접 멈췄거나 끝까지 본 뒤에는 다시 저절로 재생하지 않는다. */
  const held = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(LENGTH);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) held.current = true;
    el.muted = true;
    const observer = new IntersectionObserver(([entry]) => {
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
  }, [captions]);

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
    <div ref={box} className={s.film} role="group" aria-label="LENS 소개 영상">
      <video
        ref={video} src="/films/guide.mp4" poster="/films/guide-preview.webp" muted playsInline preload="metadata"
        aria-label="LENS 소개 영상, 같은 뉴스도 내 방식대로"
        onClick={toggle}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { held.current = true; }}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); }}
      >
        <track ref={track} kind="captions" src="/films/guide-ko.vtt" srcLang="ko" label="한국어" />
      </video>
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
