import { Stack, useLocalSearchParams } from 'expo-router';
import { WebPage } from '../src/components/WebPage';
import { memoryPath } from '../src/features/home/homeCards';

export default function TimemachineScreen() {
  const { story } = useLocalSearchParams<{ story?: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: '그때 그 시절' }} />
      <WebPage path={memoryPath(story)} nativeHeader />
    </>
  );
}
