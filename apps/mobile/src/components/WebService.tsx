import { Stack } from 'expo-router';
import { WebPage } from './WebPage';

export const WEB_SERVICES = [
  { title: '그때 그 시절', path: '/timemachine' },
  { title: '에디터 톡', path: '/character-chat' },
  { title: 'MY LENS', path: '/mylens' },
] as const;

export function WebService({ path }: { path: typeof WEB_SERVICES[number]['path'] }) {
  const service = WEB_SERVICES.find(item => item.path === path)!;
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: service.title }} />
      <WebPage path={path} />
    </>
  );
}
