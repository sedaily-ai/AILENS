import { Redirect } from 'expo-router';

// 예전 듣기 목록 링크는 홈에서 이어 간다.
export default function ListenIndex() {
  return <Redirect href="/" />;
}
