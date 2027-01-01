import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { kstToday } from '../timeline/dates';
import { ECON_CATEGORIES } from '@ailens/domain';
import { CategoryResults } from '../category/CategoryScreen';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClockCounterClockwise } from '../../ui/icons';
import { AppHeader } from '../../components/AppHeader';
import { CategoryChips } from '../../components/CategoryChips';
import { MiniPlayer } from '../../components/MiniPlayer';
import { colors } from '../../theme';
import { groupByCategory } from '../home/model';
import { CategorySection } from '../home/sections/CategorySection';
import { LettersSection } from '../home/sections/LettersSection';
import { VideoSection, WebtoonSection } from '../home/sections/MediaRails';
import { useHomeData, type HomeData } from '../home/useHomeData';
import { LatestSection } from '../home/sections/LatestSection';

type Section = { key: string; render: () => React.ReactElement | null };

function buildSections(data: HomeData): Section[] {
  const groups = groupByCategory(data.latest.slice(5));
  const cat = (from: number, to: number): Section[] =>
    groups.slice(from, to).map((g) => ({ key: `cat-${g.category.slug}`, render: () => <CategorySection group={g} /> }));
  return [
    { key: 'latest', render: () => <LatestSection items={data.latest.slice(0, 5)} title="최신 기사" /> },
    ...cat(0, 4),
    { key: 'webtoon', render: () => <WebtoonSection items={data.webtoons} /> },
    { key: 'video', render: () => <VideoSection items={data.videos} /> },
    ...cat(4, 6),
    { key: 'letters', render: () => <LettersSection items={data.issueLetters} /> },
    ...cat(6, 9),
  ];
}

export function DiscoverScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ topic?: string }>();
  const topic = ECON_CATEGORIES.find(item => item.slug === params.topic)?.slug ?? '';
  const { state, refreshing, reload, refresh } = useHomeData({ media: true });
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <AppHeader title="뉴스" beforeSearch={
        <>
          <Pressable accessibilityRole="link" accessibilityLabel="타임머신, 과거 신문 보기" onPress={() => router.push('/timemachine')} style={styles.archive}>
            <ClockCounterClockwise size={19} color="#334b80" weight="bold" />
            <Text style={styles.archiveLabel}>타임머신</Text>
          </Pressable>
          <Pressable accessibilityRole="link" accessibilityLabel="날짜별 기사" style={styles.calendar}
            onPress={() => router.push({ pathname: '/paper/[date]', params: { date: kstToday() } })}>
            <Ionicons name="calendar-outline" size={22} color={colors.text} />
          </Pressable>
        </>
      } />
      <CategoryChips active={topic} onSelect={slug => router.setParams({ topic: slug })} />
      <View style={styles.body}>
        {topic ? <CategoryResults key={topic} slug={topic} /> : state.status === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator color="#2563eb" />
          </View>
        ) : state.status === 'error' ? (
          <View style={styles.center}>
            <Text style={styles.msg}>불러오지 못했어요. {state.message}</Text>
            <Pressable style={styles.btn} onPress={reload} accessibilityRole="button">
              <Text style={styles.btnText}>다시 시도</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={buildSections(state.data)}
            keyExtractor={(s) => s.key}
            renderItem={({ item }) => item.render()}
            ItemSeparatorComponent={() => <View style={styles.divider} />}
            contentContainerStyle={styles.list}
            onRefresh={refresh}
            refreshing={refreshing}
            initialNumToRender={3}
            windowSize={7}
          />
        )}
      </View>
      <MiniPlayer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  calendar: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  archive: { flexDirection: 'row', gap: 5, alignItems: 'center', minHeight: 40, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#eff4ff' },
  archiveLabel: { fontWeight: '700', fontSize: 14, color: '#334b80' },
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  list: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  btn: { marginTop: 16, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f3f4f6' },
  btnText: { color: colors.text, fontSize: 14, fontWeight: '600' },
});
