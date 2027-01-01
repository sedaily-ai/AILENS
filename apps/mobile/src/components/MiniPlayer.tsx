import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useRouter } from 'expo-router';
import { Headphones, Pause, Play, X } from '../ui/icons';
import { displayHeadline } from '@ailens/domain';
import { usePlayer } from '../features/player/PlayerContext';
import { accent, colors } from '../theme';

/**
 * 하단 미니 플레이어. 전역 PlayerProvider 상태를 그대로 보여 준다. 재생을 시작한 뒤에만 나타나고(제목·진행·재생/일시정지·닫기), 본체를 누르면 상세 플레이어가 열린다.
 */
export function MiniPlayer() {
  const router = useRouter();
  const { current, playing, loading, position, duration, toggle, close } = usePlayer();
  const progress = duration > 0 ? Math.min(1, position / duration) : 0;
  if (!current) return null;

  return (
    <View style={styles.bar}>
      <View style={[styles.progress, { width: `${progress * 100}%` }]} />
      <Pressable
        style={styles.main}
        onPress={() => router.push({ pathname: '/listen/[slug]', params: { slug: current.id } })}
        accessibilityRole="button"
        accessibilityLabel="재생 화면 열기"
      >
        <Headphones size={30} color={colors.brand} weight="duotone" />
        <View style={styles.text}>
          <Text style={styles.label}>기사 팟캐스트</Text>
          <Text style={styles.title} numberOfLines={1}>
            {displayHeadline(current.title)}
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={styles.play}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={playing ? '일시정지' : '재생'}
      >
        {loading && !playing ? <ActivityIndicator color="#fff" /> : (playing ? <Pause size={22} color="#fff" weight="fill" /> : <Play size={22} color="#fff" weight="fill" />)}
      </Pressable>
      <Pressable onPress={close} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기">
        <X size={20} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#f8f8f6',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  progress: { position: 'absolute', top: 0, left: 0, height: 2, backgroundColor: colors.beta.text },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  label: { fontSize: 12, fontWeight: '700', color: colors.beta.text },
  title: { marginTop: 2, fontSize: 15, color: colors.text },
  play: { width: 46, height: 46, borderRadius: 23, backgroundColor: accent.main, alignItems: 'center', justifyContent: 'center' },
});
