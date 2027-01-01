import { View } from 'react-native';

export function LensMark({ size }: { size: number }) {
  const gap = size / 18;
  const side = (size - gap) / 2;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#fff' }}>
      {['#3B82F6', '#EF4444', '#10B981', '#F59E0B'].map((backgroundColor, i) => (
        <View key={backgroundColor} style={{
          position: 'absolute', width: side, height: side, backgroundColor,
          left: i % 2 ? side + gap : 0, top: i >= 2 ? side + gap : 0,
        }} />
      ))}
    </View>
  );
}
