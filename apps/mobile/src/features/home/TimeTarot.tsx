import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path, Rect } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { Text } from '../../ui/Text';
import { X } from '../../ui/icons';
import { memoryPath, SITE } from './homeCards';

const url = SITE + '/embed/home';

// 홈의 나머지 영역만 감추고 원래 DOM과 React 이벤트, 효과음, 카드 상태는 유지한다.
const showDeck = `
  (() => {
    if (location.origin !== '${SITE}') return;
    const deck = document.querySelector('.ptm[data-cards-only]');
    const send = value => window.ReactNativeWebView.postMessage('lens-deck:' + value);
    if (!deck) return send('missing');
    const style = document.createElement('style');
    style.textContent = [
      '[data-app-deck-parent] { display: contents !important; }',
      '[data-app-deck-parent] > :not([data-app-deck-parent], .ptm) { display: none !important; }',
      'body { margin: 0 !important; }',
      '.ptm[data-cards-only] { min-height: 100vh; }'
    ].join(' ');
    document.head.appendChild(style);
    for (let el = deck.parentElement; el && el !== document.documentElement; el = el.parentElement) {
      el.setAttribute('data-app-deck-parent', '');
    }
    deck.addEventListener('click', event => {
      const link = event.target.closest('a.ptm-link');
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      send(link.pathname + link.hash);
    }, true);
    window.scrollTo(0, 0);
    send('ready');
  })();
  true;
`;

export function TimeTarot() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const close = () => {
    setOpen(false);
    setStatus('loading');
  };
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="타로, 그날의 신문 뽑기" style={s.trigger}>
        <Svg width={23} height={25} viewBox="0 0 24 26">
          <Rect x={3} y={5} width={14} height={19} rx={2} rotation={-12} origin="10,15" stroke="#61489a" fill="white" strokeWidth={1.4} />
          <Rect x={7} y={2} width={15} height={20} rx={2.5} fill="#56408d" />
          <Path d="M14.5 5 Q15 11 20 12 Q15 13 14.5 19 Q14 13 9 12 Q14 11 14.5 5" fill="#ffe6a2" />
        </Svg>
        <Text style={s.triggerText}>타로</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
          <View style={s.sheet}>
            <View style={s.bar}>
              <Text style={s.title}>타임머신 타로</Text>
              <Pressable onPress={close} hitSlop={10} accessibilityLabel="닫기" accessibilityRole="button"><X size={22} color="#28243b" /></Pressable>
            </View>
            <View style={s.body}>
              {open && status !== 'error' && (
                <WebView
                  source={{ uri: url }}
                  injectedJavaScript={showDeck}
                  onShouldStartLoadWithRequest={req => req.url === url || req.url === 'about:blank'}
                  onError={() => setStatus('error')}
                  onMessage={({ nativeEvent }) => {
                    // Android WebMessageListener는 전체 URL 대신 origin만 보낸다.
                    if (![url, SITE, SITE + '/'].includes(nativeEvent.url)) return;
                    if (!nativeEvent.data.startsWith('lens-deck:')) return;
                    const value = nativeEvent.data.slice('lens-deck:'.length);
                    if (value === 'ready') return setStatus('ready');
                    const story = memoryPath(value);
                    if (!story.startsWith('/timemachine/result')) return setStatus('error');
                    close();
                    router.push({ pathname: '/timemachine', params: { story } });
                  }}
                />
              )}
              {status !== 'ready' && (
                <View style={s.overlay}>
                  {status === 'loading' ? <ActivityIndicator color="#56408d" /> : (
                    <>
                      <Text>카드를 불러오지 못했어요.</Text>
                      <Pressable onPress={() => setStatus('loading')} accessibilityRole="button" hitSlop={12}>
                        <Text style={s.triggerText}>다시 시도</Text>
                      </Pressable>
                    </>
                  )}
                </View>
              )}
            </View>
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
  sheet: { height: 550, maxHeight: '92%', width: '100%', maxWidth: 510, alignSelf: 'center', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#fffaf1', overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 54 },
  title: { fontWeight: '700', fontSize: 16, color: '#302653' },
  body: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: '#fffaf1' },
});
