import { FormatIcon, icons } from './FormatIcon';
import { useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { articleSummary } from './articleSummary';
import { displayCategoryLabel, categoryForDataLabel, displayHeadline } from '@ailens/domain';
import type { LensPost } from '@ailens/api-client';
import { headlineForScreen, kstDateTime, mediaClock } from '../../lib/format';
import { usePlayer } from '../player/PlayerContext';
import { Text } from '../../ui/Text';
import { RichText } from './RichText';

/** 기사 제목과 요약은 형식을 전환해도 유지한다. */
export function ArticleHeader({ lens, scale }: { lens: LensPost; scale: number }) {
  const cat = lens.category ? displayCategoryLabel(lens.category) : null;
  const source = lens.source_url;
  const summary = articleSummary(lens);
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
      <Text accessibilityRole="header" accessibilityLabel={displayHeadline(lens.headline)} textBreakStrategy="balanced" style={styles.h1}>{headlineForScreen(displayHeadline(lens.headline))}</Text>
      <View style={styles.sum}>
        <View style={styles.sumHead}>
          <Text style={styles.sumTitle}>{summary ? '✦  LENS 요약' : 'AI LENS 편집팀'}</Text>
          {source && (
            <Pressable onPress={() => void Linking.openURL(source)} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.lnk}>기사 원문 보기 ↗</Text>
            </Pressable>
          )}
        </View>
        {!!summary && <RichText text={summary} keepWords numbers style={[styles.sumText, { fontSize: 16 * scale, lineHeight: 25 * scale }]} />}
      </View>
    </View>
  );
}

export function ArticlePhoto({ lens }: { lens: LensPost }) {
  const [aspectRatio, setAspectRatio] = useState(16 / 9);
  if (!lens.photo_image_url) return null;
  const source = lens.source_url;
  return (
    <View style={styles.photo}>
      <Image source={{ uri: lens.photo_image_url }} style={[styles.photoImg, { aspectRatio }]} resizeMode="contain"
        onLoad={({ nativeEvent: { source } }) => {
          if (source.width && source.height) setAspectRatio(Math.max(0.8, source.width / source.height));
        }} accessibilityLabel={displayHeadline(lens.headline)} />
      {source ? (
        <Pressable style={styles.credit} onPress={() => void Linking.openURL(source)} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.cap}>사진 출처 원문 참조 ↗</Text>
        </Pressable>
      ) : <View style={styles.credit}><Text style={styles.cap}>사진 · 서울경제</Text></View>}
    </View>
  );
}

export interface PickerTab {
  key: 'letter' | 'webtoon' | 'podcast' | 'video';
  name: string;
  amount: string;
}

function PodcastAmount({ uri, fallback }: { uri: string; fallback: string }) {
  const { current, duration } = usePlayer();
  return <Text style={styles.fmtAmtText}>{current?.uri === uri && duration > 0 ? mediaClock(duration) : fallback}</Text>;
}

export function FormatPicker({ tabs, active, onSelect, audio }: {
  tabs: PickerTab[]; active: number; onSelect: (i: number) => void; audio?: string | null;
}) {
  return (
    <View style={styles.fmtRow} accessibilityRole="tablist">
      {tabs.map((t, i) => {
        const on = i === active;
        const [, , accent] = icons[t.key];
        return (
          <Pressable key={t.key} style={[styles.fmt, on && { borderBottomColor: accent }]} onPress={() => onSelect(i)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <View style={on && { transform: [{ scale: 1.09 }] }}>
              <FormatIcon format={t.key} size={42} />
            </View>
            <Text style={[styles.fmtName, on && styles.fmtNameOn]}>{t.name}</Text>
            {t.key === 'podcast' && audio
              ? <PodcastAmount uri={audio} fallback={t.amount} />
              : <Text style={styles.fmtAmtText}>{t.amount}</Text>}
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
  photoImg: { width: '100%', borderRadius: 10, backgroundColor: '#f6f7f9' },
  credit: { position: 'absolute', right: 10, bottom: 10, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7, backgroundColor: 'rgba(10,20,36,0.76)' },
  cap: { fontSize: 12, fontWeight: '500', color: '#fff' },
  lnk: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  sum: { padding: 16, backgroundColor: '#f0f4ff', borderRadius: 14, gap: 9 },
  sumHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sumTitle: { fontSize: 15, fontWeight: '800', color: '#1d4ed8' },
  sumText: { color: '#293955', letterSpacing: -0.17 },
  fmtRow: { flexDirection: 'row', borderColor: '#dce3ee', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  fmt: { flex: 1, minHeight: 100, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', gap: 3, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  fmtName: { fontSize: 14, fontWeight: '600', color: '#475569', textAlign: 'center' },
  fmtNameOn: { fontWeight: '800', color: '#111827' },
  fmtAmtText: { fontSize: 12, color: '#5f6d83', textAlign: 'center' },
});
