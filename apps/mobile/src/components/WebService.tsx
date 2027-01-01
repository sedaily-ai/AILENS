import { SafeAreaView } from 'react-native-safe-area-context';
import { MiniPlayer } from './MiniPlayer';
import { WebPage } from './WebPage';

/** 서비스 자체 헤더와 탭 바 사이에 웹 콘텐츠를 표시한다. */
export function WebService({ path }: { path: '/character-chat' | '/mylens' }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }} edges={['top']}>
      <WebPage path={path} />
      <MiniPlayer />
    </SafeAreaView>
  );
}
