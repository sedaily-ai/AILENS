import { Stack } from 'expo-router';
import { WebPage } from '../src/components/WebPage';

export default function TimemachineScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: '그때 그 시절' }} />
      <WebPage path="/timemachine" />
    </>
  );
}
