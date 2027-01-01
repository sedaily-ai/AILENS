import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text } from '../ui/Text';
import { useRouter } from 'expo-router';
import { ECON_CATEGORIES } from '@ailens/domain';
import { accent, colors } from '../theme';

const topics = [{ slug: '', label: '종합' }, ...ECON_CATEGORIES];

export function CategoryChips({ active = '', onSelect }: { active?: string; onSelect?: (slug: string) => void }) {
  const router = useRouter();
  const scroll = useRef<ScrollView>(null);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.wrap}>
      {topics.map(({ slug, label }) => {
        const selected = slug === active;
        return (
          <Pressable
            key={slug}
            style={[styles.chip, selected && styles.on]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onLayout={event => {
              if (selected) scroll.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - 190), animated: false });
            }}
            onPress={() => {
              if (onSelect) onSelect(slug);
              else if (!slug) router.navigate({ pathname: '/discover', params: { topic: '' } });
              else if (!selected) router.replace({ pathname: '/category/[slug]', params: { slug } });
            }}
          >
            <Text style={[styles.text, selected && styles.active]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 0, backgroundColor: colors.bg, borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { paddingHorizontal: 20, gap: 22 },
  chip: { minHeight: 46, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  text: { fontSize: 16, fontWeight: '600', color: colors.textFaint },
  active: { color: accent.main, fontWeight: '800' },
  on: { borderBottomColor: accent.main },
});
