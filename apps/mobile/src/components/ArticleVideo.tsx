import { useEffect } from 'react';
import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useWindowDimensions } from 'react-native';
import { usePlayer } from '../features/player/PlayerContext';
import { videoRatio } from '../lib/format';

/** 기사 탭에서는 직접 재생하고 영상 전용 화면에서만 자동 재생한다. */
export function ArticleVideo({ url, autoPlay = false, onDuration }: { onDuration?: (seconds: number) => void; url: string; autoPlay?: boolean }) {
  const { height } = useWindowDimensions();
  const { pause } = usePlayer();
  const player = useVideoPlayer(url);
  const loaded = useEvent(player, 'sourceLoad');
  useEffect(() => {
    if (loaded && Number.isFinite(loaded.duration) && loaded.duration > 0) onDuration?.(loaded.duration);
  }, [loaded, onDuration]);
  const changed = useEvent(player, 'videoTrackChange');
  const track = changed?.videoTrack ?? player.videoTrack ?? loaded?.availableVideoTracks[0] ?? player.availableVideoTracks[0];

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying) pause();
  });
  useEffect(() => {
    if (autoPlay) player.play();
  }, [autoPlay, player]);

  return (
    <VideoView
      player={player}
      style={{ width: '100%', aspectRatio: videoRatio(track?.size), maxHeight: height * 0.78 }}
      nativeControls
      contentFit="contain"
      allowsPictureInPicture
    />
  );
}
