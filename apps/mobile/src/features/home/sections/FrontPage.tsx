import { useEffect, useState } from 'react';
import { getPost, type LensPost } from '@ailens/api-client';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FormatIcon } from '../../article/FormatIcon';
import { articleSummary } from '../../article/articleSummary';
import { displayCategoryLabel, readMinutes } from '@ailens/domain';
import { Text } from '../../../ui/Text';
import { accent, colors } from '../../../theme';
import { headlineForScreen, kstDateTime } from '../../../lib/format';
import { articleFormats } from '../../article/formats';
import type { HomeData } from '../useHomeData';
import { LatestSection } from './LatestSection';
import { LivingCards, MemoryCards } from './HomeCards';
import { frontStories, PAPER_TABS } from '../model';

export function FrontPage({ data }: { data: HomeData }) {
  const [section, setSection] = useState('전체');
  const [position, setPosition] = useState(0);
  const stories = frontStories(data.lens, data.latest, section);
  const at = Math.min(position, Math.max(0, stories.length - 1));
  const lead = stories[at];
  const others = stories.filter(item => item.id !== lead?.id);
  const rest = data.latest.filter(item => !stories.some(post => post.id === item.id));
  const paperDate = data.lens.find(post => post.paper_section)?.date;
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
  const post = detail && detail.id === lead?.id ? detail : story;
  const formats = articleFormats(post?.lenses ?? []);
  const brief = post ? articleSummary(post) : lead?.excerpt;
  const paragraphs = post?.lenses?.find(item => item.label === '레터')?.paragraphs;
  const length = paragraphs?.join('').length;
  const minutes = length ? readMinutes(length) : null;
  return (
    <View style={styles.page}>
      <View style={styles.sections}>
        {PAPER_TABS.map(({ key, paperSection }) => {
          const selected = section === paperSection;
          return (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }}
              onPress={() => { setSection(paperSection); setPosition(0); }}
              style={[styles.tab, selected && styles.selected]}>
              <Text style={[styles.tabText, selected && styles.active]}>{paperSection === '전체' ? '종합' : paperSection}</Text>
            </Pressable>
          );
        })}
        {paperDate && (
          <Link href={{ pathname: '/paper/[date]', params: { date: paperDate } }} asChild>
            <Pressable style={styles.archive} accessibilityRole="link">
              <Text style={styles.date}>지난 지면</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
            </Pressable>
          </Link>
        )}
      </View>
      {lead ? <>
        <View style={styles.meta}>
          <Text style={styles.category}>{displayCategoryLabel(lead.category) || '주요 뉴스'}</Text>
          <Text style={styles.date}>{kstDateTime(lead.publishedAt, lead.date)}</Text>
          {minutes && <Text style={styles.date}>·  약 {minutes}분</Text>}
          {stories.length > 1 && <View style={styles.pager}>
            <Pressable disabled={!at} onPress={() => setPosition(at - 1)} accessibilityRole="button" accessibilityLabel="이전 기사" style={styles.arrow}>
              <Ionicons name="chevron-back" size={17} color={at ? colors.text : colors.line} />
            </Pressable>
            <Text style={styles.date}>{at + 1} / {stories.length}</Text>
            <Pressable disabled={at === stories.length - 1} onPress={() => setPosition(at + 1)} accessibilityRole="button" accessibilityLabel="다음 기사" style={styles.arrow}>
              <Ionicons name="chevron-forward" size={17} color={at < stories.length - 1 ? colors.text : colors.line} />
            </Pressable>
          </View>}
        </View>
        <Link href={{ pathname: '/article/[slug]', params: { slug: lead.id } }} asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.title} textBreakStrategy="balanced" accessibilityLabel={lead.title}>{headlineForScreen(lead.title)}</Text>
            {lead.imageUrl && <Image source={{ uri: lead.imageUrl }} style={styles.photo} resizeMode="contain" />}
            {!!brief && <Text numberOfLines={4} style={styles.summary}>{brief}</Text>}
          </Pressable>
        </Link>
        {formats.length > 0 && (
          <View style={styles.formats}>
            {formats.map(({ index, key, name }) => (
              <Link key={index} href={{ pathname: '/article/[slug]', params: { slug: lead.id, format: String(index) } }} asChild>
                <Pressable style={styles.format} accessibilityRole="link">
                  <FormatIcon format={key} size={22} />
                  <Text style={styles.formatName}>{name}</Text>
                </Pressable>
              </Link>
            ))}
          </View>
        )}
        <LatestSection items={others} />
      </> : <Text style={styles.empty}>{section === '전체' ? '종합' : section} 기사를 준비하고 있어요.</Text>}
      <LivingCards refreshKey={data} />
      <MemoryCards refreshKey={data} />
      {rest.length > 0 && (
        <View style={styles.latest}>
          <LatestSection items={rest.slice(0, 3)} title="최신 기사" moreHref={{ pathname: '/discover', params: { topic: '' } }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 12, backgroundColor: colors.bg },
  sections: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, marginBottom: 10 },
  tab: { marginRight: 17, minHeight: 45, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent', flexShrink: 1 },
  selected: { borderBottomColor: accent.main },
  tabText: { fontSize: 16, fontWeight: '600', color: colors.textMuted },
  active: { color: accent.main, fontWeight: '800' },
  archive: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  pager: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', marginVertical: 36, color: colors.textMuted },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  category: { fontSize: 13, fontWeight: '700', color: accent.ink, backgroundColor: accent.soft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  date: { fontSize: 13, color: colors.textFaint },
  title: { fontWeight: '800', color: colors.text, fontSize: 25, lineHeight: 34, letterSpacing: -0.8, marginTop: 8 },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 18, marginTop: 14, backgroundColor: colors.imagePlaceholder },
  summary: { fontSize: 15.5, lineHeight: 24, color: colors.textMuted, marginTop: 13 },
  formats: { marginTop: 12, marginBottom: 6, flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  format: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 13, backgroundColor: '#f4f6fa', paddingHorizontal: 5, gap: 4 },
  formatName: { fontSize: 13, fontWeight: '600', color: colors.textSub },
  latest: { marginTop: 28 },
});
