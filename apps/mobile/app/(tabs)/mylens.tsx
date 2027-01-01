import { useLocalSearchParams } from 'expo-router';
import { WebService } from '../../src/components/WebService';
import { livingPath } from '../../src/features/home/homeCards';

export default function MyLensTab() {
  const { card } = useLocalSearchParams<{ card?: string }>();
  return <WebService path={livingPath(card)} />;
}
