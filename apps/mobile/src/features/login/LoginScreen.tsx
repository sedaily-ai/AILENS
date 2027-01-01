import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LensMark } from '../../ui/LensMark';
import { FONT, Text, TextInput } from '../../ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { checkPassword, isPasswordValid, PASSWORD_REQUIREMENT_MESSAGE } from '@ailens/domain';
import { useAuth } from '../../auth/AuthContext';
import {
  confirmForgotPassword,
  confirmSignUpCode,
  forgotPassword,
  resendConfirmationCode,
  signInWithEmail,
  signUpWithEmail,
  type AuthResult,
} from '../../auth/emailAuth';
import { colors } from '../../theme';

type Mode = 'login' | 'signup' | 'confirm' | 'forgot' | 'reset';

const CODE_LENGTH = 6; // Cognito 확인 코드는 항상 6자리 숫자
const RESEND_COOLDOWN_S = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EYEBROWS: Record<Mode, string> = {
  login: 'LOGIN', signup: 'SIGN UP', confirm: 'VERIFY', forgot: 'RESET', reset: 'RESET PASSWORD',
};

const TITLES: Record<Mode, string> = {
  login: '로그인',
  signup: '회원가입',
  confirm: '이메일 인증',
  forgot: '비밀번호 찾기',
  reset: '새 비밀번호 설정',
};

/**
 * 로그인 — 웹 /login 과 같은 흐름(이메일 로그인·가입·이메일 인증·비밀번호 찾기·Google)을 앱 화면으로 옮겼다.
 * 가입·로그인 규칙과 오류 문구는 src/auth/emailAuth.ts 에 있고, 비밀번호 정책은 웹과 공용(@ailens/domain)이다.
 */
export function LoginScreen() {
  const router = useRouter();
  const { signIn: signInWithGoogle, refresh } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const go = (next: Mode, opts: { keepPassword?: boolean } = {}) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setCode('');
    if (!opts.keepPassword) {
      setPassword('');
      setPassword2('');
    }
  };

  const finish = async () => {
    await refresh();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  /** 공통 제출 래퍼: 중복 제출 방지 + 오류 문구 표시. 성공 시 onOk. */
  const run = async (fn: () => Promise<AuthResult>, onOk: (r: AuthResult) => void | Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const r = await fn();
      if (r.success) await onOk(r);
      else {
        setError(r.error ?? '요청에 실패했습니다.');
        if (r.unconfirmedAccount) setMode('signup');
        if (r.codeInvalid) setCode('');
      }
    } finally {
      setBusy(false);
    }
  };

  const trimmed = email.trim();
  const emailOk = EMAIL_RE.test(trimmed);
  const pwChecks = checkPassword(password);
  const pwOk = isPasswordValid(password);

  const submit = () => {
    if (mode === 'login') {
      if (!emailOk || !password) return setError('이메일과 비밀번호를 입력해 주세요.');
      void run(() => signInWithEmail(trimmed, password), finish);
    } else if (mode === 'signup') {
      if (!name.trim()) return setError('이름을 입력해 주세요.');
      if (!emailOk) return setError('올바른 이메일을 입력해 주세요.');
      if (!pwOk) return setError(PASSWORD_REQUIREMENT_MESSAGE);
      if (password !== password2) return setError('비밀번호가 서로 달라요.');
      void run(() => signUpWithEmail(trimmed, password, name.trim()), (r) => {
        if (r.needsConfirmation) {
          go('confirm');
          setNotice('인증 코드를 이메일로 보냈어요.');
          setCooldown(RESEND_COOLDOWN_S);
        } else go('login');
      });
    } else if (mode === 'confirm') {
      if (code.length !== CODE_LENGTH) return setError(`${CODE_LENGTH}자리 인증 코드를 입력해 주세요.`);
      void run(() => confirmSignUpCode(trimmed, code), async (r) => {
        if (r.signedIn) await finish();
        else {
          go('login');
          setNotice('이메일 인증이 끝났어요. 로그인해 주세요.');
        }
      });
    } else if (mode === 'forgot') {
      if (!emailOk) return setError('올바른 이메일을 입력해 주세요.');
      void run(() => forgotPassword(trimmed), () => {
        go('reset');
        setNotice('인증 코드를 이메일로 보냈어요.');
        setCooldown(RESEND_COOLDOWN_S);
      });
    } else {
      if (code.length !== CODE_LENGTH) return setError(`${CODE_LENGTH}자리 인증 코드를 입력해 주세요.`);
      if (!pwOk) return setError(PASSWORD_REQUIREMENT_MESSAGE);
      if (password !== password2) return setError('비밀번호가 서로 달라요.');
      void run(() => confirmForgotPassword(trimmed, code, password), () => {
        go('login');
        setNotice('비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.');
      });
    }
  };

  const resend = () => {
    if (cooldown > 0) return;
    const action = mode === 'reset' ? () => forgotPassword(trimmed) : () => resendConfirmationCode(trimmed);
    void run(action, () => {
      setNotice('인증 코드를 다시 보냈어요.');
      setCooldown(RESEND_COOLDOWN_S);
    });
  };

  const showPasswordRules = (mode === 'signup' || mode === 'reset') && password.length > 0;
  const cta = { login: '로그인', signup: '가입하기', confirm: '인증하기', forgot: '인증 코드 받기', reset: '비밀번호 변경' }[mode];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.top}>
        <Pressable
          onPress={() => (mode === 'login' || mode === 'confirm' ? (router.canGoBack() ? router.back() : router.replace('/')) : go('login'))}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="뒤로"
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <LensMark size={20} />
        <Text style={styles.wordmark}>LENS</Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView key={mode} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            <LensMark size={52} />
            <Text style={styles.brand}>{EYEBROWS[mode]}</Text>
            <Text style={styles.title} accessibilityRole="header">{TITLES[mode]}</Text>
            <Text style={styles.sub}>
              {mode === 'confirm' || mode === 'reset'
                ? `${trimmed}로 보낸 ${CODE_LENGTH}자리 코드를 입력해 주세요.`
                : mode === 'forgot' ? '가입한 이메일로 인증 코드를 보내드려요.' : '같은 뉴스를 네 개의 렌즈로'}
            </Text>
          </View>
          {mode === 'signup' ? (
            <Field label="이름" value={name} onChangeText={setName} placeholder="홍길동" autoComplete="name" textContentType="name" autoCapitalize="words" />
          ) : null}
          {mode !== 'confirm' && mode !== 'reset' ? (
            <Field label="이메일" value={email} onChangeText={setEmail} placeholder="email@example.com" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          ) : null}
          {mode === 'login' || mode === 'signup' ? (
            <Field
              label="비밀번호"
              value={password}
              onChangeText={setPassword}
              placeholder={mode === 'signup' ? '8자 이상' : '비밀번호'}
              secure
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              textContentType={mode === 'signup' ? 'newPassword' : 'password'}
              onSubmitEditing={mode === 'login' ? submit : undefined}
            />
          ) : null}
          {mode === 'confirm' || mode === 'reset' ? (
            <Field label="인증 코드" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, CODE_LENGTH))} placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={CODE_LENGTH} />
          ) : null}
          {mode === 'reset' ? (
            <Field label="새 비밀번호" value={password} onChangeText={setPassword} placeholder="8자 이상" secure autoComplete="new-password" textContentType="newPassword" />
          ) : null}
          {showPasswordRules ? (
            <View style={styles.rules}>
              {pwChecks.map(({ rule, passed }) => (
                <View key={rule.id} style={styles.rule}>
                  <Ionicons name={passed ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={passed ? '#16a34a' : colors.textFaint} />
                  <Text style={[styles.ruleText, passed && { color: '#16a34a' }]}>{rule.label}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {mode === 'signup' || mode === 'reset' ? (
            <Field label="비밀번호 확인" value={password2} onChangeText={setPassword2} placeholder="비밀번호 한 번 더" secure autoComplete="new-password" textContentType="newPassword" onSubmitEditing={submit} />
          ) : null}

          {mode === 'login' ? (
            <Pressable onPress={() => go('forgot')} style={styles.forgot} accessibilityRole="button">
              <Text style={styles.link}>비밀번호를 잊으셨나요?</Text>
            </Pressable>
          ) : null}
          {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
          {notice ? <Text style={styles.notice} accessibilityLiveRegion="polite">{notice}</Text> : null}

          <Pressable style={[styles.cta, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy} accessibilityRole="button">
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>{cta}</Text>}
          </Pressable>

          {mode === 'confirm' || mode === 'reset' ? (
            <Pressable onPress={resend} disabled={cooldown > 0 || busy} style={styles.linkWrap} accessibilityRole="button">
              <Text style={[styles.link, cooldown > 0 && { color: colors.textFaint }]}>{cooldown > 0 ? `코드 다시 받기 (${cooldown}초)` : '코드 다시 받기'}</Text>
            </Pressable>
          ) : null}

          {mode === 'login' || mode === 'signup' ? (
            <>
              <View style={styles.or}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>또는</Text>
                <View style={styles.orLine} />
              </View>
              <Pressable style={styles.google} disabled={busy} onPress={() => void signInWithGoogle()} accessibilityRole="button">
                <Svg width={18} height={18} viewBox="0 0 24 24">
                  <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </Svg>
                <Text style={styles.googleText}>Google로 계속하기</Text>
              </Pressable>
              <View style={styles.links}>
                <Text style={styles.link}>{mode === 'login' ? '계정이 없으신가요?' : '이미 계정이 있나요?'}</Text>
                <Pressable onPress={() => go(mode === 'login' ? 'signup' : 'login')} disabled={busy} hitSlop={10} accessibilityRole="button">
                  <Text style={styles.linkStrong}>{mode === 'login' ? '회원가입' : '로그인'}</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Pressable onPress={() => go('login')} disabled={busy} style={styles.linkWrap} accessibilityRole="button">
              <Text style={styles.link}>← 로그인으로 돌아가기</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  secure,
  ...input
}: { label: string; secure?: boolean } & React.ComponentProps<typeof TextInput>) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, focused && { borderColor: colors.text }]}>
        <TextInput
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, input.autoComplete === 'one-time-code' && styles.code]}
          placeholderTextColor={colors.textFaint}
          secureTextEntry={secure && !shown}
          autoCapitalize={input.autoCapitalize ?? 'none'}
          autoCorrect={false}
          accessibilityLabel={label}
        />
        {secure ? (
          <Pressable onPress={() => setShown((s) => !s)} hitSlop={8} accessibilityRole="button" accessibilityLabel={shown ? '비밀번호 숨기기' : '비밀번호 보기'}>
            <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textFaint} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 18, height: 56, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  wordmark: { fontSize: 16, fontWeight: '700', color: colors.text },
  body: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 40 },
  heading: { alignItems: 'center', marginTop: 32, marginBottom: 16 },
  brand: { marginTop: 16, fontSize: 11, fontWeight: '700', letterSpacing: 2.2, color: colors.textMuted },
  title: { marginTop: 6, fontSize: 28, fontFamily: FONT.serif, letterSpacing: -0.5, color: colors.text },
  sub: { marginTop: 8, fontSize: 14, lineHeight: 21, color: colors.textMuted, textAlign: 'center' },
  forgot: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
  code: { textAlign: 'center', fontSize: 22, letterSpacing: 6 },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 50, borderRadius: 8, borderWidth: 1, borderColor: colors.line },
  googleText: { fontSize: 15, fontWeight: '700', color: colors.text },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  orText: { fontSize: 12.5, color: colors.textFaint },
  field: { marginTop: 14 },
  label: { fontSize: 12.5, fontWeight: '700', color: colors.textSub, marginBottom: 8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, borderRadius: 8, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, backgroundColor: '#fff' },
  input: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: 0 },
  rules: { marginTop: 10, gap: 6 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ruleText: { fontSize: 12.5, color: colors.textFaint },
  error: { marginTop: 14, fontSize: 13.5, lineHeight: 20, color: '#dc2626' },
  notice: { marginTop: 14, fontSize: 13.5, lineHeight: 20, color: '#2563eb' },
  cta: { marginTop: 14, minHeight: 50, borderRadius: 8, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  linkWrap: { marginTop: 10, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  links: { marginTop: 24, gap: 8, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  link: { fontSize: 13.5, color: colors.textMuted },
  linkStrong: { fontSize: 14, fontWeight: '800', color: colors.text },
});
