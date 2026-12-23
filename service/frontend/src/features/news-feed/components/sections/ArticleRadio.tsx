import { useRef, useState } from 'react';
import { Mic2, Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { readHost } from '@/shared/lib/onboardingStorage';
import { EDITORS } from '@ailens/domain';
import { designs, EditorPortrait, scenePortraits } from '@/entities/editor';
import type { CmsLensItem } from '@/shared/lib/api/cmsPostTypes';
import s from './ArticleRadio.module.css';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const rates = [1, 1.25, 1.5, 2, .75];

export function ArticleRadio({ item, editorId: author, headline }: { item: CmsLensItem; editorId: string; headline: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [failed, setFailed] = useState(false);
  // 공용 음원은 선택한 에디터의 표지를 쓴다. 녹음은 기사 원본 그대로다.
  const [preferred] = useState(() => readHost());
  const editorId = Object.hasOwn(designs, author) ? author
    : preferred && Object.hasOwn(designs, preferred) ? preferred : 'mincheol';
  const profile = designs[editorId];
  const editor = EDITORS.find(e => e.id === editorId);
  const scene = scenePortraits[editorId];
  if (!item.media_url) return <span className="lv-msg">오디오를 찾지 못했어요.</span>;
  const seek = (value: number) => {
    if (ref.current && duration) ref.current.currentTime = Math.max(0, Math.min(value, duration));
  };
  const toggle = () => {
    const audio = ref.current;
    if (!audio) return;
    if (!audio.paused) return audio.pause();
    if (failed) audio.load();
    void audio.play().catch(() => setFailed(true));
  };
  return (
    <div className={s.player}>
      <audio ref={ref} src={item.media_url} autoPlay preload="metadata"
        onPlaying={() => { setPlaying(true); setFailed(false); }}
        onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onError={() => { setFailed(true); setPlaying(false); }}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onDurationChange={e => { if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration); }} />
      <div className={s.art} style={{ backgroundColor: profile?.tint, color: profile?.accent }}>
        {profile && <EditorPortrait editorId={editorId} src={scene ?? `/characters/${editorId}.webp`} large active={playing && !scene} />}
        <span className={s.brand}><Mic2 size={16} aria-hidden /> LENS RADIO</span>
        <span className={s.byline}>{editor?.nickname ?? '서울경제'} {profile?.name}</span>
        {profile && <svg viewBox="0 0 192 76" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d={profile.ink} />
        </svg>}
      </div>
      <h2>{headline}</h2>
      <input type="range" aria-label="재생 위치" aria-valuetext={clock(time)} disabled={!duration}
        min={0} max={duration} step={.1} value={time} onChange={e => seek(e.target.valueAsNumber)}
        style={{ backgroundSize: `${duration ? time / duration * 100 : 0}% 3px` }} />
      <div className={s.times}><span>{clock(time)}</span><span>{duration ? clock(duration) : '–:––'}</span></div>
      <div className={s.controls}>
        <button type="button" aria-label={`재생 속도 ${rate}배, 변경`} onClick={() => {
          const next = rates[(rates.indexOf(rate) + 1) % rates.length];
          if (ref.current) ref.current.playbackRate = next;
          setRate(next);
        }}>{rate}×</button>
        {[-10, 10].map(delta => (
          <button key={delta} type="button" disabled={!duration} aria-label={delta < 0 ? '10초 뒤로' : '10초 앞으로'} onClick={() => seek(time + delta)}>
            {delta < 0 ? <RotateCcw size={29} /> : <RotateCw size={29} />}<small>10</small>
          </button>
        ))}
        <button type="button" className={s.play} aria-label={playing ? '일시정지' : '재생'} onClick={toggle}>
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
      </div>
      {failed && <p role="status">소리를 불러오지 못했어요. 재생을 다시 눌러 주세요.</p>}
      {item.transcript?.trim() && <details><summary>대본 읽기</summary>{item.transcript}</details>}
    </div>
  );
}
