import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Link } from 'expo-router';
import { LIVING_FEED } from '@ailens/domain';
import { Text } from '../../../ui/Text';
import { colors } from '../../../theme';
import { indicators, memories, type Indicator } from '../homeCards';
import { useHomeCards } from '../useHomeCards';
import { SectionHeader } from './SectionHeader';

const teal = '#00776e';

function Trend({ card }: { card: Indicator }) {
  const { points, chart } = card;
  if (!points.length) return null;
  const values = points.flatMap(p => p.value === null ? [] : [p.value]);
  const high = Math.max(...values);
  const low = Math.min(...values);
  const start = Date.parse(points[0].date);
  const span = Date.parse(points[points.length - 1].date) - start;
  const label = chart === 'line' ? '최근 1년' : '최근 14일 · 점은 미관측';
  return (
    <View style={styles.graph} accessible accessibilityLabel={label + ' 최저 ' + low + '원 최고 ' + high + '원'}>
      <Svg width={94} height={40} viewBox="0 0 100 44">
        {chart === 'bars' ? points.map(({ date, value }, i) => {
          const height = value === null ? 3 : Math.max(4, value / high * 40);
          return <Rect key={date} x={7 * i} y={42 - height} width={5} height={height} rx={2} fill={value === null ? '#a8b9b8' : teal} />;
        }) : (
          <Path d={points.map(({ date, value }, i) => {
            const x = (Date.parse(date) - start) / span * 98 + 1;
            const y = high === low ? 22 : 2 + (high - Number(value)) / (high - low) * 40;
            return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
          }).join('')} stroke={teal} strokeWidth={1.7} strokeLinejoin="round" fill="none" />
        )}
      </Svg>
      <Text style={styles.legend}>{label}</Text>
    </View>
  );
}

export function LivingCards({ refreshKey }: { refreshKey: unknown }) {
  const cards = useHomeCards(LIVING_FEED, indicators, refreshKey);
  const width = Math.min(336, useWindowDimensions().width - 66);
  return (
    <View style={styles.section}>
      <SectionHeader title="MY LENS 생활경제" right="전체보기" href={{ pathname: '/mylens', params: { card: '' } }} />
      {cards.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + 12} decelerationRate="fast" style={styles.rail} contentContainerStyle={styles.content}>
          {cards.map(card => (
            <Link key={card.key} href={{ pathname: '/mylens', params: { card: card.key } }} asChild>
              <Pressable style={StyleSheet.flatten([styles.card, { width }])} accessibilityRole="link">
                <Text style={styles.name}>{card.title}</Text>
                <View style={styles.row}>
                  <View style={styles.number}>
                    <Text style={styles.basis}>{card.basis}</Text>
                    <Text style={styles.value}>{card.amount}</Text>
                  </View>
                  <Trend card={card} />
                </View>
                <Text style={styles.context}>{card.context}</Text>
                <Text style={styles.source}>{card.source}</Text>
                <Text style={styles.action}>{card.action}  →</Text>
              </Pressable>
            </Link>
          ))}
        </ScrollView>
      ) : (
        <Link href="/mylens" asChild>
          <Pressable style={styles.card} accessibilityRole="link">
            <Text style={styles.name}>환율과 생활 물가 확인하기  →</Text>
          </Pressable>
        </Link>
      )}
    </View>
  );
}

export function MemoryCards({ refreshKey }: { refreshKey: unknown }) {
  const items = useHomeCards('/api/home-cards', memories, refreshKey);
  if (!items.length) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="그 시절 이야기" right="전체보기" href="/timemachine" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.content}>
        {items.map(item => (
          <Link key={item.path} href={{ pathname: '/timemachine', params: { story: item.path } }} asChild>
            <Pressable accessibilityRole="link" style={styles.story}>
              <Image source={{ uri: item.image }} style={styles.image} resizeMode={item.path.includes('/cards/') ? 'contain' : 'cover'} />
              <Text style={styles.meta}>{item.category}  ·  {item.date.replaceAll('-', '.')}</Text>
              <Text style={styles.title} numberOfLines={3}>{item.title}</Text>
            </Pressable>
          </Link>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  rail: { marginHorizontal: -20 },
  content: { gap: 12, paddingHorizontal: 20 },
  card: { backgroundColor: '#eaf8f5', borderRadius: 20, padding: 18 },
  name: { color: teal, fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginVertical: 10, gap: 8 },
  number: { flexGrow: 1, flexBasis: 132, gap: 4 },
  basis: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
  value: { fontSize: 25, color: colors.text, fontWeight: '800', letterSpacing: -0.6 },
  context: { fontSize: 14, lineHeight: 20, color: colors.textSub, fontWeight: '600' },
  graph: { alignItems: 'center', gap: 3 },
  legend: { fontSize: 10.5, color: colors.textMuted },
  source: { marginTop: 12, lineHeight: 17, fontSize: 12, color: colors.textMuted },
  action: { marginTop: 14, fontSize: 14, color: teal, fontWeight: '700' },
  story: { width: 185, gap: 7 },
  image: { width: '100%', height: 128, backgroundColor: '#f8f3ec', borderRadius: 15 },
  meta: { fontSize: 12, fontWeight: '600', color: '#895328' },
  title: { fontSize: 16, lineHeight: 22, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
});
