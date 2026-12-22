import { useEffect, useRef, useState } from 'react';
import { Pause, Volume2 } from 'lucide-react';
import type { CastMember } from '../lib/cast';

export function Greeting({ editor, inScene = false }: { editor: CastMember; inScene?: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const audio = ref.current;
    return () => audio?.pause();
  }, []);
  if (!editor.voice) return null;
  const caption = editor.voiceText?.split('\n\n')[0]?.trim();
  return <>
    <audio ref={ref} preload="none" src={editor.voice} onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    <button className="cc-wave" aria-pressed={playing} onClick={() => {
      const audio = ref.current;
      if (!audio) return;
      setError(false);
      if (audio.paused) void audio.play().catch(() => setError(true));
      else audio.pause();
    }}>
      {playing ? <Pause size={15} fill="currentColor" aria-hidden /> : inScene ? <Volume2 size={17} aria-hidden /> : null}
      {!inScene && <span aria-hidden>{[6,12,19,10,16,8,13,5].map((h,i) => <i key={i} style={{height:h,animationDelay: `-${i*83}ms`}} />)}</span>}
      {playing ? '멈추기' : error ? '다시 듣기' : '인사 듣기'}
    </button>
    {inScene && playing && caption && <p className="cc-scene-caption" role="status">{caption}</p>}
  </>;
}
