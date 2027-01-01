import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from './AppHeader';
import { MiniPlayer } from './MiniPlayer';
import { WebPage } from './WebPage';

export function WebService({ path, title }: { path: string; title: string }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }} edges={['top']}>
      <AppHeader title={title} />
      <WebPage path={path} nativeHeader />
      <MiniPlayer />
    </SafeAreaView>
  );
}
