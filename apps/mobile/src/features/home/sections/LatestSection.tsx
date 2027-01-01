import { View } from 'react-native';
import type { Href } from 'expo-router';
import { NewsRow } from '../../../components/NewsRow';
import type { FeedItem } from '../model';
import { SectionHeader } from './SectionHeader';

export function LatestSection({ items, title, moreHref }: { items: FeedItem[]; title?: string; moreHref?: Href }) {
  if (!items.length) return null;
  return (
    <View>
      {title && <SectionHeader title={title} right={moreHref ? '더 보기' : undefined} href={moreHref} />}
      {items.map((item, i) => <NewsRow key={item.id} item={item} divider={i > 0} />)}
    </View>
  );
}
