import { markStep } from '../home/dailyProgress';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createAudioPlayer, setAudioModeAsync, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { displayHeadline } from '@ailens/domain';

export interface PodcastTrack {
  id: string;
  title: string;
  uri: string;
  date: string;
  published_at?: string | null;
  category?: string | null;
  transcript?: string | null;
}

interface PlayerValue {
  current: PodcastTrack | null;
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  rate: number;
  play: (track: PodcastTrack) => void;
  pause: () => void;
  toggle: () => void;
  seekTo: (seconds: number) => void;
  setRate: (rate: number) => void;
  close: () => void;
}

const PlayerContext = createContext<PlayerValue | null>(null);

/** 기사 팟캐스트와 미니 플레이어가 같은 음원과 재생 위치를 공유한다. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const playerRef = useRef<AudioPlayer | null>(null);
  if (!playerRef.current) playerRef.current = createAudioPlayer(null);
  const player = playerRef.current;
  const status = useAudioPlayerStatus(player);

  const [current, setCurrent] = useState<PodcastTrack | null>(null);
  const [rate, setRateState] = useState(1);

  // 한 번만: 무음 모드·백그라운드 재생·잠금화면 컨트롤을 위해 doNotMix.
  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix', shouldPlayInBackground: true }).catch(() => {});
    return () => player.remove();
  }, [player]);

  const play = useCallback(
    (item: PodcastTrack) => {
      setCurrent(item);
      player.replace({ uri: item.uri });
      player.setPlaybackRate(rate);
      player.play();
      void markStep('format');
      player.setActiveForLockScreen(true, { title: displayHeadline(item.title), artist: 'AI LENS · 기사 팟캐스트' });
    },
    [player, rate]
  );

  const value = useMemo<PlayerValue>(
    () => ({
      current,
      playing: status.playing,
      loading: !!current && (!status.isLoaded || status.isBuffering),
      position: status.currentTime,
      duration: status.duration,
      rate,
      play,
      pause: () => { if (player.playing) player.pause(); },
      toggle: () => (player.playing ? player.pause() : player.play()),
      seekTo: (s) => void player.seekTo(Math.max(0, s)),
      setRate: (r) => {
        setRateState(r);
        player.setPlaybackRate(r);
      },
      close: () => {
        player.pause();
        player.clearLockScreenControls();
        setCurrent(null);
      },
    }),
    [current, status, rate, play, player]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer 는 <PlayerProvider> 안에서만 쓸 수 있습니다.');
  return ctx;
}
