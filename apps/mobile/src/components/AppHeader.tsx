import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useRouter } from 'expo-router';
import { CaretLeft, GearSix, MagnifyingGlass, User } from '../ui/icons';
import { useAuth } from '../auth/AuthContext';
import { accent, colors } from '../theme';

/**
 * 상단바. 햄버거는 두지 않는다(뉴닉 방식): 주 이동은 하단 탭, 계정·설정·약관·로그인은 /account 가 맡는다.
 *  · 홈(기본): 좌 LENS 제호, 우 검색 · 프로필 — 로고는 홈에만 둔다.
 *  · 그 밖의 탭(title 지정): 좌 화면 이름(큰 글씨), 우 검색. 로고와 화면 이름이 겹쳐 보이지 않게 한다.
 *  · 보관함(settings): 우 검색 대신 계정·설정(/account) 진입 아이콘 — 프로필이 곧 보관함 이므로.
 */
export function AppHeader({ title, settings, back }: { title?: string; settings?: boolean; back?: boolean }) {
  const router = useRouter();
  const { state } = useAuth();
  const signedIn = state.status === 'signedIn';
  return (
    <View style={styles.bar}>
      {title ? (
        <View style={styles.titleRow}>
          {back ? (
            <Pressable hitSlop={10} onPress={() => router.back()} style={styles.btn} accessibilityRole="button" accessibilityLabel="뒤로">
              <CaretLeft size={22} color={colors.text} weight="bold" />
            </Pressable>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
        </View>
      ) : (
        <View style={styles.brandRow} accessibilityRole="header">
          <View style={styles.mark}>
            {['#3984fc', '#f34249', '#06bf89', '#ffa20a'].map(color => (
              <View key={color} style={{ width: 11, height: 11, backgroundColor: color }} />
            ))}
          </View>
          <Text style={styles.brand} accessibilityLabel="AI LENS">LENS</Text>
        </View>
      )}
      <View style={styles.icons}>
        {settings ? (
          <Pressable hitSlop={6} onPress={() => router.push('/account')} style={styles.btn} accessibilityRole="button" accessibilityLabel="계정 · 설정">
            <GearSix size={25} color={colors.text} weight="light" />
          </Pressable>
        ) : (
          <>
            <Pressable hitSlop={6} onPress={() => router.push('/search')} style={styles.btn} accessibilityRole="button" accessibilityLabel="검색">
              <MagnifyingGlass size={25} color={colors.text} weight="light" />
            </Pressable>
            {title ? null : (
              <Pressable hitSlop={6} onPress={() => router.push('/account')} style={styles.btn} accessibilityRole="button" accessibilityLabel="내 계정">
                <User size={25} color={signedIn ? accent.main : colors.text} weight={signedIn ? 'fill' : 'light'} />
              </Pressable>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 배경은 투명 — 화면 바탕(홈은 연한 회색)과 이어져 상단바가 따로 떠 보이지 않는다. 구분선도 없다.
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 16, height: 60 },
  title: { flexShrink: 1, fontSize: 24, fontWeight: '800', letterSpacing: -0.6, color: colors.text },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 23, height: 23, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', gap: 1 },
  brand: { fontFamily: 'serif', fontWeight: 'bold', fontSize: 29, letterSpacing: -1.4, color: colors.text },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // 아이콘은 테두리·배경 없이 24px 선 아이콘만 둔다(터치 영역은 40px). 로그인 상태의 프로필만 파랑으로 채운다.
  btn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
