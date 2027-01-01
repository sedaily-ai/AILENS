import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { listPosts, type LensPost, type LetterPost } from '@ailens/api-client';
import { Text } from '../../src/ui/Text';
import { AsyncView } from '../../src/components/AsyncView';
import { clampDate, isValidDate, kstToday, longDate } from '../../src/features/timeline/dates';
import { calendarMonth } from '../../src/features/discover/calendar';
import { buildLatest } from '../../src/features/home/model';
import { LatestSection } from '../../src/features/home/sections/LatestSection';
import { useAsync } from '../../src/lib/useAsync';
import { accent, colors } from '../../src/theme';

// 기존 /paper/[date] 링크도 같은 날짜의 기사 목록을 연다.
export default function ArticlesByDate() {
  const router = useRouter();
  const { date: raw } = useLocalSearchParams<{ date: string }>();
  const today = kstToday();
  const date = isValidDate(raw) ? clampDate(raw, today) : today;
  const { year, month, offset, days, previous, next } = calendarMonth(date);
  const select = (value: string) => router.setParams({ date: value });
  const prevDisabled = clampDate(previous, today) !== previous;
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.body}>
      <Stack.Screen options={{ headerShown: true, title: '날짜별 기사', headerShadowVisible: false }} />
      <View style={styles.bar}>
        <Pressable disabled={prevDisabled} onPress={() => select(previous)} style={styles.arrow} accessibilityRole="button" accessibilityLabel="이전 달">
          <Ionicons name="chevron-back" size={21} color={prevDisabled ? colors.line : colors.text} />
        </Pressable>
        <Text style={styles.month} accessibilityRole="header">{year}년 {month}월</Text>
        <Pressable disabled={next > today} onPress={() => select(next)} style={styles.arrow} accessibilityRole="button" accessibilityLabel="다음 달">
          <Ionicons name="chevron-forward" size={21} color={next > today ? colors.line : colors.text} />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {Array.from('일월화수목금토').map(day => <Text key={day} style={styles.week}>{day}</Text>)}
        {Array.from({ length: offset }, (_, i) => <View key={i} style={styles.cell} />)}
        {days.map(day => {
          const selected = day === date;
          const disabled = day > today;
          return (
            <Pressable key={day} style={styles.cell} onPress={() => select(day)} disabled={disabled}
              accessibilityRole="button" accessibilityLabel={longDate(day)} accessibilityState={{ selected, disabled }}>
              <View style={[styles.day, day === today && styles.today, selected && styles.selected]}>
                <Text style={[styles.number, disabled && styles.disabled, selected && styles.active]}>{Number(day.slice(-2))}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.heading}>
        <Text style={styles.title}>{longDate(date).slice(6)}</Text>
        {date !== today && <Pressable onPress={() => select(today)} accessibilityRole="button" hitSlop={10}>
          <Text style={styles.reset}>오늘로 돌아가기</Text>
        </Pressable>}
      </View>
      <DayArticles key={date} date={date} />
    </ScrollView>
  );
}

function DayArticles({ date }: { date: string }) {
  const { state, reload } = useAsync(async signal => {
    const options = { date, limit: 100, signal };
    const [letters, lens] = await Promise.all([
      listPosts<LetterPost>('letters', options),
      listPosts<LensPost>('lens', options),
    ]);
    return buildLatest(letters, lens).filter(item => item.date === date);
  }, [date]);
  return (
    <AsyncView state={state} onRetry={reload}>
      {items => items.length ? <LatestSection items={items} /> : (
        <Text style={styles.empty}>이날 발행된 기사가 없어요. 다른 날짜를 선택해 주세요.</Text>
      )}
    </AsyncView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg },
  body: { paddingHorizontal: 20, paddingBottom: 48 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 19, fontWeight: '800', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18 },
  week: { width: '14.2857%', textAlign: 'center', color: colors.textMuted, fontSize: 13, paddingVertical: 10 },
  cell: { width: '14.2857%', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  day: { minWidth: 36, minHeight: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderColor: accent.main, borderWidth: 1 },
  selected: { backgroundColor: accent.main },
  number: { fontSize: 16, fontWeight: '600', color: colors.text },
  active: { color: '#fff', fontWeight: '800' },
  disabled: { color: '#bec6d3' },
  heading: { borderTopWidth: 1, borderColor: colors.line, paddingTop: 20, paddingBottom: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  reset: { fontSize: 14, fontWeight: '600', color: accent.ink },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 32, lineHeight: 22 },
});
