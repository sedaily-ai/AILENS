import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Text } from '../../../ui/Text';

function Envelope() {
  return (
    <Svg width={58} height={52} viewBox="0 0 64 56">
      <G rotation={-10} origin="32,28">
        <Path d="M6 22 29 5Q32 3 35 5L58 22V47Q58 51 54 51H10Q6 51 6 47Z" fill="#4075ed" />
        <Rect x={13} y={9} width={38} height={35} rx={4} fill="#fff" />
        <Path d="M21 18H43M21 24H36" stroke="#9cbcff" strokeWidth={3} strokeLinecap="round" />
        <Path d="M6 22 32 38 58 22V47Q58 51 54 51H10Q6 51 6 47Z" fill="#84afff" />
        <Path d="M7 49 29 33Q32 31 35 33L57 49Q56 51 53 51H11Q8 51 7 49" fill="#588efb" />
      </G>
      <Circle cx={51} cy={11} r={7} fill="#ff795b" stroke="#eef4ff" strokeWidth={2} />
    </Svg>
  );
}

function Archive() {
  return (
    <Svg width={58} height={52} viewBox="0 0 64 56">
      <G rotation={9} origin="32,28">
        <Rect x={12} y={6} width={44} height={40} rx={6} fill="#ffac51" />
        <Rect x={6} y={12} width={44} height={40} rx={5} fill="#fff" stroke="#f5d8ac" />
        <Rect x={10} y={16} width={36} height={29} rx={2} fill="#ffdb93" />
        <Circle cx={35} cy={24} r={5} fill="#ff8b49" />
        <Path d="M10 37 22 25 35 38 40 33 46 39V45H10Z" fill="#d68650" />
        <Path d="M10 43 19 36 28 41 39 31 46 38V45H10Z" fill="#995846" />
      </G>
      <Circle cx={49} cy={41} r={12} fill="#ff8841" stroke="white" strokeWidth={2} />
      <Path d="M49 35V41L53 44" stroke="white" strokeLinecap="round" strokeWidth={2.5} fill="none" />
    </Svg>
  );
}

const links = [
  { href: '/letter', title: '레터', caption: '이슈를 한눈에', Icon: Envelope, backgroundColor: '#eef4ff' },
  { href: '/timemachine', title: '그때 그 시절', caption: '과거 신문 여행', Icon: Archive, backgroundColor: '#fff4e6' },
] as const;

export function HomeShortcuts() {
  return (
    <View style={styles.row}>
      {links.map(({ href, title, caption, Icon, backgroundColor }) => (
        <Link key={href} href={href} asChild>
          <Pressable accessibilityRole="link" style={StyleSheet.flatten([styles.tile, { backgroundColor }])}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.caption}>{caption}</Text>
            <View style={styles.art}><Icon /></View>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, marginTop: 20 },
  tile: { flex: 1, borderRadius: 19, paddingTop: 15, paddingHorizontal: 16, paddingBottom: 9 },
  title: { color: '#152138', fontWeight: '800', fontSize: 18, letterSpacing: -0.5 },
  caption: { marginTop: 3, fontSize: 13, fontWeight: '500', color: '#526076' },
  art: { alignSelf: 'flex-end', marginRight: -4, marginTop: -4 },
});
