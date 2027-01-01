import { useEffect, useState } from 'react';
import { getPost, type LensPost } from '@ailens/api-client';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { displayCategoryLabel } from '@ailens/domain';
import { Text } from '../../../ui/Text';
import { accent, colors } from '../../../theme';
import { kstDateTime } from '../../../lib/format';
import { articleFormats } from '../../article/formats';
import type { HomeData } from '../useHomeData';
import { LatestSection } from './LatestSection';
import { WEB_SERVICES } from '../../../components/WebService';

const services = [{ title: '레터', path: '/letter' }, ...WEB_SERVICES] as const;

export function ServiceLinks() {
  return (
    <View style={styles.nav}>
      {services.map(({ title: name, path: href }) => (
        <Link key={href} href={href} asChild>
          <Pressable accessibilityRole="link" style={styles.link}>
            <Text style={styles.label}>{name}</Text>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

export function FrontPage({ data }: { data: HomeData }) {
  const [lead, ...rest] = data.latest;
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
  if (!lead) return null;
  const formats = articleFormats((detail?.id === lead.id ? detail.lenses : story?.lenses) ?? []);
  return (
    <View style={styles.page}>
      <Link href={{ pathname: '/article/[slug]', params: { slug: lead.id } }} asChild>
        <Pressable accessibilityRole="link">
          <View style={styles.meta}>
            <Text style={styles.category}>{displayCategoryLabel(lead.category) || '주요 뉴스'}</Text>
            <Text style={styles.date}>{kstDateTime(lead.publishedAt, lead.date)}</Text>
          </View>
          <Text style={styles.title}>{lead.title}</Text>
          {lead.imageUrl && <Image source={{ uri: lead.imageUrl }} style={styles.photo} resizeMode="contain" />}
          {!!lead.excerpt && <Text numberOfLines={3} style={styles.summary}>{lead.excerpt}</Text>}
        </Pressable>
      </Link>
      {formats.length > 0 && (
        <View style={styles.formats}>
          {formats.map(({ index, icon, name }) => (
            <Link key={index} href={{ pathname: '/article/[slug]', params: { slug: lead.id, format: String(index) } }} asChild>
              <Pressable style={styles.format} accessibilityRole="link">
                <Ionicons name={icon} size={21} color={accent.ink} />
                <Text style={styles.formatName}>{name}</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      )}
      {rest.length > 0 && (
        <View style={styles.latest}>
          <LatestSection items={rest.slice(0, 3)} title="최신 기사" moreHref="/discover" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, borderBottomWidth: 1, borderBottomColor: colors.text, paddingHorizontal: 16 },
  link: { minHeight: 46, flexShrink: 1, justifyContent: 'center', paddingHorizontal: 4 },
  label: { fontSize: 15, fontWeight: '700', color: colors.text },
  page: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: colors.bg },
  meta: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  category: { fontSize: 14, fontWeight: '800', color: accent.ink },
  date: { fontSize: 13, color: colors.textFaint },
  title: { fontWeight: '800', color: colors.text, fontSize: 26, lineHeight: 35, letterSpacing: -0.8, marginTop: 8 },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 10, marginTop: 15, backgroundColor: colors.imagePlaceholder },
  summary: { fontSize: 16, lineHeight: 25, color: colors.textSub, marginTop: 13 },
  formats: { marginTop: 16, backgroundColor: accent.soft, borderRadius: 12, flexDirection: 'row' },
  format: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 12 },
  formatName: { fontSize: 13, fontWeight: '700', color: accent.ink },
  latest: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 22, paddingTop: 20 },
});
