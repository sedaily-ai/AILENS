import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';
import { Text } from '../../ui/Text';
import { CardArt } from './CardArt';

const symbols = ['달', '모래시계', '해'];
const inks = ['#28365f', '#563969', '#893e42'];

interface Props {
  index: number;
  date: string;
  selected: boolean;
  reduced: boolean;
  stack: Animated.Value;
  spacing: number;
  onPress: () => void;
}

export function TarotCard({ index, date, selected, reduced, stack, spacing, onPress }: Props) {
  const flip = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const toValue = selected ? 1 : 0;
    if (reduced) return flip.setValue(toValue);
    const animation = Animated.timing(flip, {
      toValue, duration: selected ? 460 : 280, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [flip, selected, reduced]);

  const color = inks[index];
  const travel = (n: number) => stack.interpolate({ inputRange: [0, 1], outputRange: [0, n] });
  return (
    <Pressable style={s.choice} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={symbols[index] + ' 카드' + (selected ? ' ' + date : '')} accessibilityState={{ selected }}>
      <Animated.View style={{ transform: [
        { translateX: travel((1 - index) * spacing) },
        { translateY: travel(index * -3) },
        { rotate: stack.interpolate({ inputRange: [0, 1], outputRange: ['0deg', (index - 1) * 8 + 'deg'] }) },
      ] }}>
        <Animated.View style={[s.card, { backgroundColor: color, transform: [
          { perspective: 850 },
          { translateY: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -16, -8] }) },
          { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
        ] }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: flip.interpolate({ inputRange: [0.49, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
            <CardArt index={index} />
          </Animated.View>
          <Animated.View style={[s.front, { opacity: flip.interpolate({ inputRange: [0.49, 0.5], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
            <Text style={[s.star, { color }]}>✦</Text>
            <Text style={[s.year, { color }]}>{date.slice(0, 4)}</Text>
            <Text style={[s.day, { color }]}>{date.slice(5).replace('-', ' · ')}</Text>
            <Text style={[s.star, { color }]}>✦</Text>
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <Animated.Text style={[s.label, { opacity: stack.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>{symbols[index]}</Animated.Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  choice: { flex: 1, gap: 10 },
  card: { width: '100%', aspectRatio: 2 / 3, borderRadius: 10 },
  front: { ...StyleSheet.absoluteFill, margin: 5, borderRadius: 6, backgroundColor: '#fff1cd', alignItems: 'center', justifyContent: 'space-evenly', transform: [{ rotateY: '180deg' }] },
  year: { fontSize: 24, fontWeight: '800', letterSpacing: -1 },
  day: { fontSize: 14, fontWeight: '700' },
  star: { fontSize: 14 },
  label: { fontSize: 14, fontWeight: '600', color: '#554970', textAlign: 'center' },
});
