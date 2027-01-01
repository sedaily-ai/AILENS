import { Image, View } from 'react-native';

// 웹과 같은 2×2 아이콘 시트. 일부 형식이 없는 기사에서도 각 위치는 고정이다.
export const icons = {
  letter: [0, 0, '#2563eb'],
  webtoon: [1, 0, '#da9200'],
  podcast: [0, 1, '#8552ce'],
  video: [1, 1, '#e64b43'],
} as const;

export function FormatIcon({ format, size }: { format: keyof typeof icons; size: number }) {
  const [col, row] = icons[format];
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Image source={require('../../../assets/images/letter-formats.webp')} accessible={false}
        style={{ width: size * 2, height: size * 2, left: -size * col, top: -size * row }} />
    </View>
  );
}
