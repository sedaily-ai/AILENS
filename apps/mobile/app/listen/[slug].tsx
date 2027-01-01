import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../src/ui/Text';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { displayHeadline } from '@ailens/domain';
import { usePlayer } from '../../src/features/player/PlayerContext';
import { kstDateTime, mediaClock } from '../../src/lib/format';
import { accent, colors } from '../../src/theme';

const RATES = [1, 1.25, 1.5, 2];
export default function ListenDetail() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const player = usePlayer();
  const [trackW, setTrackW] = useState(0);
  const post = player.current;
  if (!post || post.id !== slug) {
    return <Redirect href={{ pathname: '/article/[slug]', params: { slug, format: '2' } }} />;
  }
  const { position: pos, duration: dur } = player;

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: true, title: '듣기' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.art}>
          <Ionicons name="headset" size={64} color={colors.brand} />
        </View>
        <Text style={styles.meta}>{[post.category, kstDateTime(post.published_at, post.date)].filter(Boolean).join('  ')}</Text>
        <Text style={styles.title}>{displayHeadline(post.title)}</Text>

        <View style={styles.seekWrap}>
          <Pressable
            style={styles.trackHit}
            onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
            onPress={(e) => dur > 0 && trackW > 0 && player.seekTo((e.nativeEvent.locationX / trackW) * dur)}
            accessibilityRole="adjustable"
            accessibilityLabel="재생 위치"
          >
            <View style={styles.track}>
              <View style={[styles.fill, { width: dur > 0 ? `${Math.min(100, (pos / dur) * 100)}%` : '0%' }]} />
            </View>
          </Pressable>
          <View style={styles.times}>
            <Text style={styles.time}>{mediaClock(pos)}</Text>
            <Text style={styles.time}>{mediaClock(dur)}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable onPress={() => player.seekTo(Math.max(0, pos - 15))} hitSlop={10} accessibilityRole="button" accessibilityLabel="15초 뒤로">
            <Ionicons name="play-back" size={28} color={colors.text} />
          </Pressable>
          <Pressable style={styles.big} onPress={player.toggle} accessibilityRole="button" accessibilityLabel={player.playing ? '일시정지' : '재생'}>
            <Ionicons name={player.playing ? 'pause' : 'play'} size={32} color="#fff" style={{ marginLeft: player.playing ? 0 : 3 }} />
          </Pressable>
          <Pressable onPress={() => player.seekTo(Math.min(dur || pos + 15, pos + 15))} hitSlop={10} accessibilityRole="button" accessibilityLabel="15초 앞으로">
            <Ionicons name="play-forward" size={28} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.rates}>
          {RATES.map((r) => (
            <Pressable key={r} onPress={() => player.setRate(r)} style={[styles.rate, player.rate === r && styles.rateOn]} accessibilityRole="button" accessibilityState={{ selected: player.rate === r }}>
              <Text style={[styles.rateText, player.rate === r && styles.rateTextOn]}>{r}x</Text>
            </Pressable>
          ))}
        </View>

        {post.transcript ? (
          <View style={styles.transcript}>
            <Text style={styles.tHead}>대본</Text>
            <Text style={styles.tBody}>{post.transcript}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 24, paddingBottom: 48 },
  art: { alignSelf: 'center', width: 160, height: 160, borderRadius: 24, backgroundColor: '#eef2ff', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  meta: { marginTop: 24, fontSize: 12.5, fontWeight: '700', color: colors.beta.text, textAlign: 'center' },
  title: { marginTop: 8, fontSize: 21, lineHeight: 30, fontWeight: '800', letterSpacing: -0.3, color: colors.text, textAlign: 'center' },
  seekWrap: { marginTop: 28 },
  trackHit: { paddingVertical: 12 },
  track: { height: 6, borderRadius: 3, backgroundColor: '#e5e7eb', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: accent.main },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  time: { fontSize: 12, color: colors.textFaint },
  controls: { marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  big: { width: 68, height: 68, borderRadius: 34, backgroundColor: accent.main, alignItems: 'center', justifyContent: 'center' },
  rates: { marginTop: 22, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  rate: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#f3f4f6' },
  rateOn: { backgroundColor: accent.main },
  rateText: { fontSize: 13, fontWeight: '700', color: colors.textSub },
  rateTextOn: { color: '#fff' },
  transcript: { marginTop: 32, paddingTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  tHead: { fontSize: 13, fontWeight: '800', letterSpacing: 1, color: colors.textFaint },
  tBody: { marginTop: 10, fontSize: 15.5, lineHeight: 26, color: '#1f2937' },
});
