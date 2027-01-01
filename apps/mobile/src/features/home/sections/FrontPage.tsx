import { useEffect, useState } from 'react';
import { getPost, type LensPost } from '@ailens/api-client';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { displayCategoryLabel } from '@ailens/domain';
import { Text } from '../../../ui/Text';
import { accent, colors } from '../../../theme';
import { headlineForScreen, kstDateTime } from '../../../lib/format';
import { articleFormats } from '../../article/formats';
import type { HomeData } from '../useHomeData';
import { LatestSection } from './LatestSection';
import { HomeShortcuts } from './HomeShortcuts';
import { pickPaperSection } from '../model';

export function FrontPage({ data }: { data: HomeData }) {
  const front = pickPaperSection(data.lens, '전체')[0];
  const lead = (front && front.date === data.latest[0]?.date && data.latest.find(item => item.id === front.id)) || data.latest[0];
  const rest = data.latest.filter(item => item.id !== lead?.id);
  const story = data.lens.find(item => item.id === lead?.id);
  const [detail, setDetail] = useState<LensPost>();
  // 목록에서 컷 수가 생략된 대표 기사만 보강한다. 홈 표시는 기다리지 않는다.
  useEffect(() => {
    if (!story?.lenses?.some(item => item.label === '웹툰' && !item.images?.length)) return;
    const controller = new AbortController();
    getPost<LensPost>(story.id, { channel: 'lens', signal: controller.signal })
      .then(post => { if (!controller.signal.aborted) setDetail(post); })
      .catch(() => { /* 목록 형식으로 유지 */ });
    return () => controller.abort();
  }, [story]);
  if (!lead) return <View style={styles.page}><HomeShortcuts /></View>;
  const formats = articleFormats((detail?.id === lead.id ? detail.lenses : story?.lenses) ?? []);
  return (
    <View style={styles.page}>
      <Link href={{ pathname: '/article/[slug]', params: { slug: lead.id } }} asChild>
        <Pressable accessibilityRole="link">
          <View style={styles.meta}>
            <Text style={styles.category}>{displayCategoryLabel(lead.category) || '주요 뉴스'}</Text>
            <Text style={styles.date}>{kstDateTime(lead.publishedAt, lead.date)}</Text>
          </View>
          <Text style={styles.title} textBreakStrategy="balanced" accessibilityLabel={lead.title}>{headlineForScreen(lead.title)}</Text>
          {lead.imageUrl && <Image source={{ uri: lead.imageUrl }} style={styles.photo} resizeMode="contain" />}
          {!!lead.excerpt && <Text numberOfLines={2} style={styles.summary}>{lead.excerpt}</Text>}
        </Pressable>
      </Link>
      {formats.length > 0 && (
        <View style={styles.formats}>
          {formats.map(({ index, icon, name }) => (
            <Link key={index} href={{ pathname: '/article/[slug]', params: { slug: lead.id, format: String(index) } }} asChild>
              <Pressable style={styles.format} accessibilityRole="link">
                <Ionicons name={icon} size={17} color={colors.textSub} />
                <Text style={styles.formatName}>{name}</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      )}
      <HomeShortcuts />
      {rest.length > 0 && (
        <View style={styles.latest}>
          <LatestSection items={rest.slice(0, 3)} title="최신 기사" moreHref={{ pathname: '/discover', params: { topic: '' } }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 10, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: colors.bg },
  meta: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  category: { fontSize: 13, fontWeight: '700', color: accent.ink, backgroundColor: accent.soft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  date: { fontSize: 13, color: colors.textFaint },
  title: { fontWeight: '800', color: colors.text, fontSize: 25, lineHeight: 34, letterSpacing: -0.8, marginTop: 8 },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 18, marginTop: 14, backgroundColor: colors.imagePlaceholder },
  summary: { fontSize: 15.5, lineHeight: 24, color: colors.textMuted, marginTop: 13 },
  formats: { marginTop: 12, flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  format: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 13, backgroundColor: '#f4f6fa', paddingHorizontal: 5, gap: 4 },
  formatName: { fontSize: 13, fontWeight: '600', color: colors.textSub },
  latest: { marginTop: 28 },
});
