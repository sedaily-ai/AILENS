import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../src/ui/Text';
import { useEffect } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { markStep } from '../../src/features/home/dailyProgress';
import { ArticleVideo } from '../../src/components/ArticleVideo';
import { getPost, type VideoPost } from '@ailens/api-client';
import { displayHeadline } from '@ailens/domain';
import { AsyncView } from '../../src/components/AsyncView';
import { kstDateTime } from '../../src/lib/format';
import { useAsync } from '../../src/lib/useAsync';
import { colors } from '../../src/theme';

// 영상 보기 — mp4 를 네이티브 플레이어로 재생한다(전체화면·PIP 는 시스템 컨트롤 사용).
export default function VideoDetail() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { state, reload } = useAsync((signal) => getPost<VideoPost>(slug, { channel: 'video', signal }), [slug]);
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: true, title: '영상' }} />
      <AsyncView state={state} onRetry={reload}>{(post) => <Player post={post} />}</AsyncView>
    </View>
  );
}

function Player({ post }: { post: VideoPost }) {
  useEffect(() => {
    void markStep('format');
  }, []);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.videoWrap}>
        {post.video_url ? <ArticleVideo key={post.video_url} url={post.video_url} autoPlay /> : <Text style={styles.empty}>영상을 불러오지 못했어요.</Text>}
      </View>
      <View style={styles.info}>
        <Text style={styles.meta}>{kstDateTime(post.published_at, post.date)}</Text>
        <Text style={styles.title}>{displayHeadline(post.title)}</Text>
        {post.excerpt ? <Text style={styles.excerpt}>{post.excerpt}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 48 },
  videoWrap: { width: '100%', minHeight: 120, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  empty: { color: '#fff' },
  info: { padding: 20 },
  meta: { fontSize: 12.5, color: colors.textFaint },
  title: { marginTop: 8, fontSize: 21, lineHeight: 29, fontWeight: '800', letterSpacing: -0.3, color: colors.text },
  excerpt: { marginTop: 12, fontSize: 14.5, lineHeight: 22, color: colors.textMuted },
});
