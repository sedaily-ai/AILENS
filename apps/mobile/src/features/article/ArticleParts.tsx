import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { displayCategoryLabel, categoryForDataLabel, displayHeadline } from '@ailens/domain';
import type { LensPost } from '@ailens/api-client';
import { kstDateTime } from '../../lib/format';
import { formatColors } from '../../theme';
import { Text } from '../../ui/Text';
import { RichText } from './RichText';

/** 기사 제목과 요약은 형식을 전환해도 유지한다. */
export function ArticleHeader({ lens, scale }: { lens: LensPost; scale: number }) {
  const cat = lens.category ? displayCategoryLabel(lens.category) : null;
  const source = lens.source_url;
  const summary = lens.context?.trim() || lens.lenses?.find(item => item.label === '레터')?.bullets?.[0];
  return (
    <View>
      <View style={styles.eyebrowRow}>
        {cat ? (
          categoryForDataLabel(lens.category) ? (
            <Link href={{ pathname: '/category/[slug]', params: { slug: categoryForDataLabel(lens.category)!.slug } }} asChild>
              <Pressable accessibilityRole="link"><Text style={styles.eyebrow}>{cat}{lens.subcategory ? ` · ${lens.subcategory}` : ''}</Text></Pressable>
            </Link>
          ) : (
            <Text style={styles.eyebrow}>{cat}</Text>
          )
        ) : null}
        <Text style={styles.date}>{kstDateTime(lens.published_at, lens.date)}</Text>
      </View>
      <Text style={styles.h1}>{displayHeadline(lens.headline)}</Text>
      <View style={styles.sum}>
        <View style={styles.sumHead}>
          <Text style={styles.sumTitle}>{summary ? 'LENS 요약' : 'AI LENS 편집팀'}</Text>
          {source && (
            <Pressable onPress={() => void Linking.openURL(source)} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.lnk}>기사 원문 보기 ↗</Text>
            </Pressable>
          )}
        </View>
        {!!summary && <RichText text={summary} numbers style={[styles.sumText, { fontSize: 16 * scale, lineHeight: 25 * scale }]} />}
      </View>
    </View>
  );
}

export function ArticlePhoto({ lens }: { lens: LensPost }) {
  if (!lens.photo_image_url) return null;
  return (
    <View style={styles.photo}>
      <Image source={{ uri: lens.photo_image_url }} style={styles.photoImg} resizeMode="contain" accessibilityLabel={displayHeadline(lens.headline)} />
      <Text style={styles.cap}>사진 · 서울경제</Text>
    </View>
  );
}

export interface PickerTab {
  key: 'letter' | 'webtoon' | 'podcast' | 'video';
  name: string;
  amount: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}

/**
 * 형식 선택기 — 회색 트랙 위를 흰 알약이 미끄러지며 선택을 알려 준다(웹 .fmt-row/.fmt-thumb). 이름 + 분량(약 2분 / 8컷 / 음성 / 영상),
 * 선택된 칸은 이름이 굵고 아이콘이 형식 색으로 물든다.
 */
export function FormatPicker({ tabs, active, onSelect }: { tabs: PickerTab[]; active: number; onSelect: (i: number) => void }) {
  const [trackW, setTrackW] = useState(0);
  const x = useRef(new Animated.Value(active)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: active, duration: 300, easing: Easing.bezier(0.22, 0.85, 0.2, 1), useNativeDriver: true }).start();
  }, [active, x]);
  const thumbW = trackW > 0 ? (trackW - 8) / tabs.length : 0;
  return (
    <View style={styles.fmtRow} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {thumbW > 0 ? (
        <Animated.View style={[styles.fmtThumb, { width: thumbW, transform: [{ translateX: x.interpolate({ inputRange: [0, tabs.length - 1 || 1], outputRange: [0, thumbW * (tabs.length - 1)] }) }] }]} />
      ) : null}
      {tabs.map((t, i) => {
        const on = i === active;
        return (
          <Pressable key={t.key} style={styles.fmt} onPress={() => onSelect(i)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${t.name}, ${t.amount}`}>
            <Text style={[styles.fmtName, on && styles.fmtNameOn]}>{t.name}</Text>
            <View style={styles.fmtAmt}>
              <Ionicons name={t.icon} size={18} color={on ? formatColors[t.key].accent : '#9ca3af'} />
              <Text style={[styles.fmtAmtText, on && { color: '#6b7280' }]}>{t.amount}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrowRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginBottom: 12, gap: 10 },
  eyebrow: { fontSize: 14, fontWeight: '700', color: '#1d4ed8' },
  date: { fontSize: 13, color: '#6b7280' },
  h1: { fontWeight: '800', fontSize: 27, lineHeight: 36, letterSpacing: -0.7, color: '#111827', marginBottom: 16 },
  photo: { marginBottom: 22 },
  photoImg: { width: '100%', aspectRatio: 16 / 9, borderRadius: 10, backgroundColor: '#f6f7f9' },
  cap: { marginTop: 6, textAlign: 'right', fontSize: 12, color: '#6b7280' },
  lnk: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  sum: { padding: 16, backgroundColor: '#f0f4ff', borderRadius: 14, gap: 9 },
  sumHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sumTitle: { fontSize: 15, fontWeight: '800', color: '#1d4ed8' },
  sumText: { color: '#293955', letterSpacing: -0.17 },
  fmtRow: { flexDirection: 'row', padding: 4, backgroundColor: '#f2f3f5', borderRadius: 16 },
  fmtThumb: { position: 'absolute', top: 4, bottom: 4, left: 4, backgroundColor: '#fff', borderRadius: 12, shadowColor: '#111827', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3 },
  fmt: { flex: 1, minHeight: 56, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', gap: 3 },
  fmtName: { fontSize: 14, fontWeight: '600', color: '#6b7280', letterSpacing: -0.14 },
  fmtNameOn: { fontWeight: '800', color: '#111827' },
  fmtAmt: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fmtAmtText: { fontSize: 12.5, color: '#9ca3af' },
});
