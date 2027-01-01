import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path, Rect } from 'react-native-svg';
import { FONT, Text } from '../../ui/Text';
import { X } from '../../ui/icons';
import { TarotCard } from './TarotCard';
import { drawIssues } from './homeCards';

export function TimeTarot() {
  const router = useRouter();
  const [deck, setDeck] = useState<ReturnType<typeof drawIssues>>([]);
  const [pick, setPick] = useState<number | null>(null);
  const issue = pick === null ? null : deck[pick];
  const [reduced, setReduced] = useState(true);
  const [spacing, setSpacing] = useState(0);
  const stack = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState(0);
  const [mixing, setMixing] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (pick === null) return reveal.setValue(0);
    if (reduced) return reveal.setValue(1);
    const animation = Animated.timing(reveal, { toValue: 1, duration: 320, delay: 150, useNativeDriver: false, easing: Easing.out(Easing.cubic) });
    animation.start();
    return () => animation.stop();
  }, [pick, reduced, reveal]);
  const shuffle = () => {
    if (mixing) return;
    setPick(null);
    setDeck(drawIssues());
    if (reduced) return;
    setMixing(true);
    const move = (toValue: number, duration: number) => Animated.timing(stack, {
      toValue, duration, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
    });
    if (!deck.length) stack.setValue(1);
    Animated.sequence([move(1, deck.length ? 280 : 200), move(0, 380)]).start(() => setMixing(false));
  };
  const close = () => {
    stack.stopAnimation();
    stack.setValue(0);
    setMixing(false);
    setPick(null);
    setDeck([]);
  };
  return (
    <>
      <Pressable onPress={shuffle} accessibilityRole="button" accessibilityLabel="타로, 그날의 신문 뽑기" style={s.trigger}>
        <Svg width={23} height={25} viewBox="0 0 24 26">
          <Rect x={3} y={5} width={14} height={19} rx={2} rotation={-12} origin="10,15" stroke="#61489a" fill="white" strokeWidth={1.4} />
          <Rect x={7} y={2} width={15} height={20} rx={2.5} fill="#56408d" />
          <Path d="M14.5 5 Q15 11 20 12 Q15 13 14.5 19 Q14 13 9 12 Q14 11 14.5 5" fill="#ffe6a2" />
        </Svg>
        <Text style={s.triggerText}>타로</Text>
      </Pressable>
      <Modal visible={deck.length > 0} transparent animationType={reduced ? 'none' : 'slide'} onRequestClose={close}>
        <View style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
          <View style={s.sheet}>
            <ScrollView contentContainerStyle={s.content}>
              <View style={s.row}>
                <Text style={s.kicker}>LENS  ·  타임머신 타로</Text>
                <Pressable onPress={close} hitSlop={10} accessibilityLabel="닫기" accessibilityRole="button"><X size={22} color="#28243b" /></Pressable>
              </View>
              <Text style={s.title} accessibilityRole="header">어느 날의 1면을 만날까요?</Text>
              <Text style={s.copy}>마음이 가는 카드를 한 장 골라 보세요.</Text>
              <View style={s.cards} onLayout={e => setSpacing((e.nativeEvent.layout.width + 12) / 3)}>
                {deck.map(([date], index) => (
                  <TarotCard key={index} index={index} date={date} selected={pick === index} reduced={reduced}
                    spacing={spacing} stack={stack} onPress={() => { if (!mixing) setPick(index); }} />
                ))}
              </View>
              {issue && (
                <Animated.View style={{ overflow: 'hidden', opacity: reveal, height: Animated.multiply(reveal, height) }}>
                  <View style={s.result} onLayout={e => setHeight(e.nativeEvent.layout.height)} accessibilityLiveRegion="polite">
                    <Text style={s.kicker}>{issue[0].replaceAll('-', '.')}  ·  {issue[1]}</Text>
                    <Text style={s.headline}>{issue[2]}</Text>
                    <Text style={s.copy}>{issue[3]}</Text>
                    <Pressable style={s.open} accessibilityRole="link" onPress={() => {
                      close();
                      router.push({ pathname: '/timemachine', params: { story: '/timemachine/result/' + issue[0] } });
                    }}><Text style={s.openText}>이날 신문 읽기  →</Text></Pressable>
                  </View>
                </Animated.View>
              )}
              <Pressable style={s.shuffle} onPress={shuffle} accessibilityRole="button"><Text style={s.label}>↻  다시 섞기</Text></Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  trigger: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 6 },
  triggerText: { fontSize: 14, fontWeight: '700', color: '#56408d' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,18,35,0.48)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#fffaf1', overflow: 'hidden' },
  content: { width: '100%', maxWidth: 510, alignSelf: 'center', padding: 24, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 14, fontWeight: '700', color: '#685097' },
  title: { marginTop: 16, fontFamily: FONT.serif, color: '#211e38', fontSize: 23 },
  copy: { marginTop: 7, fontSize: 15, lineHeight: 23, color: '#575265' },
  cards: { flexDirection: 'row', gap: 12, marginVertical: 26 },
  result: { position: 'absolute', left: 0, right: 0, top: 0 },
  label: { fontSize: 14, fontWeight: '600', color: '#554970', textAlign: 'center' },
  headline: { fontSize: 20, fontWeight: '800', color: '#211e38', marginTop: 8 },
  open: { marginTop: 18, backgroundColor: '#302653', borderRadius: 13, paddingVertical: 16 },
  openText: { fontSize: 16, fontWeight: '700', textAlign: 'center', color: '#fff' },
  shuffle: { paddingVertical: 15 },
});
