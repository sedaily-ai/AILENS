'use client';

import { useRef, useState, type FormEvent } from 'react';
import { accountRequest } from './accountRequest';
import styles from './login.module.css';

const steps = {
  login: ['로그인', 'AI LENS에서 쓰던 이메일로 로그인할 수 있어요.', '로그인'],
  signup: ['회원가입', 'AI LENS와 MY LENS에서 함께 쓸 계정을 만들어요.', '회원가입'],
  confirm: ['이메일 인증', '이메일로 받은 인증번호를 입력해 주세요.', '인증하기'],
  forgot: ['비밀번호 찾기', '가입한 이메일로 인증번호를 보내드려요.', '인증번호 받기'],
  reset: ['새 비밀번호 설정', '새 비밀번호는 AI LENS에도 적용돼요.', '비밀번호 변경'],
};
type Mode = keyof typeof steps;
const paths = {
  email: 'M4 4.5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM3 6l9 7 9-7',
  lock: 'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 10V7a5 5 0 0 1 10 0v3m-5 4v3',
  show: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  hide: 'M3 3l18 18M9 5.5Q17 3 22 12l-3 4M6 7Q3 9 2 12q5 9 14 6M10 10a3 3 0 0 0 4 4',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  code: 'M5 9h14M5 15h14M10 4 8 20M16 4l-2 16',
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export default function LoginForm({
  initialMode,
  access,
}: {
  initialMode: 'login' | 'signup';
  access: 'live' | 'preview' | 'unavailable';
}) {
  const enabled = access === 'live';
  const [mode, setMode] = useState<Mode>(initialMode);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = busy || access === 'unavailable';
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [title, description, submit] = steps[mode];
  const needsCode = mode === 'confirm' || mode === 'reset';
  const needsPassword = mode === 'login' || mode === 'signup' || mode === 'reset';

  function change(next: Mode, note = '') {
    setMode(next);
    setVisible(false);
    setMessage(note);
    setError('');
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function send(resend = false) {
    if (busy || !enabled || !form.current) return;
    const fields = new FormData(form.current);
    const action = resend ? (mode === 'reset' ? 'forgot' : 'resend') : mode;
    const data = {
      action,
      email: fields.get('email'),
      password: !resend && needsPassword ? fields.get('password') : undefined,
      code: !resend && needsCode ? fields.get('code') : undefined,
    };
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await accountRequest('/api/auth/cognito', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        redirect: 'error',
        cache: 'no-store',
      });
      if (response.status === 204 && mode === 'login') {
        location.replace('/mylens#home');
        return;
      }
      if (response.status === 429) {
        setError('요청이 많아요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const result = await response.json();
      if (result.code === 'unconfirmed')
        change('confirm', '가입 인증이 필요해요. 번호가 없다면 다시 받기를 눌러 주세요.');
      else if (result.code === 'reset_required') change('forgot', '비밀번호를 다시 설정해 주세요.');
      else if (!response.ok) setError(result.message || '잠시 후 다시 시도해 주세요.');
      else if (resend) setMessage('이메일에서 새 인증번호를 확인해 주세요.');
      else if (mode === 'forgot') change('reset');
      else if (mode === 'signup' && !result.confirmed) change('confirm');
      else if (mode === 'reset') change('login', '비밀번호를 변경했어요. 새 비밀번호로 로그인해 주세요.');
      else change('login', '가입이 완료됐어요. 이메일로 로그인해 주세요.');
    } catch {
      setError('연결을 확인하고 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (access === 'preview') {
      setMessage('미리보기에서는 입력한 내용을 서버로 보내지 않아요.');
      return;
    }
    void send();
  }

  return (
    <div className={styles.content}>
      <h1 id="login-title" tabIndex={-1} ref={heading}>
        {title}
      </h1>
      <p className={styles.description}>
        {access === 'preview' ? '미리보기예요. 테스트용 정보만 입력해 주세요.' : description}
      </p>
      <form
        ref={form}
        method="post"
        action="/mylens/login"
        autoComplete={enabled ? 'on' : 'off'}
        onSubmit={handleSubmit}
        aria-busy={busy}
      >
        <label htmlFor="email">이메일</label>
        <div className={styles.field}>
          <Icon name="email" />
          <input
            id="email"
            type="email"
            name={enabled ? 'email' : undefined}
            required
            autoComplete={enabled ? 'username' : 'off'}
            maxLength={254}
            readOnly={needsCode || locked}
            placeholder="이메일 주소를 입력해 주세요"
          />
        </div>
        {needsCode && (
          <>
            <div className={styles.row}>
              <label htmlFor="code">인증번호</label>
              <button type="button" disabled={busy || !enabled} onClick={() => send(true)}>
                다시 받기
              </button>
            </div>
            <div className={styles.field}>
              <Icon name="code" />
              <input
                id="code"
                name="code"
                inputMode="numeric"
                required
                autoComplete="one-time-code"
                maxLength={32}
                readOnly={busy || !enabled}
                placeholder="이메일로 받은 인증번호"
              />
            </div>
          </>
        )}
        {needsPassword && (
          <>
            <div className={styles.row}>
              <label htmlFor="password">{mode === 'reset' ? '새 비밀번호' : '비밀번호'}</label>
              {mode === 'login' && (
                <button type="button" disabled={busy} onClick={() => change('forgot')}>
                  비밀번호 찾기
                </button>
              )}
            </div>
            <div key={mode} className={styles.field}>
              <Icon name="lock" />
              <input
                id="password"
                name={enabled ? 'password' : undefined}
                type={visible ? 'text' : 'password'}
                required
                maxLength={256}
                minLength={mode === 'login' ? undefined : 8}
                aria-describedby={mode === 'login' ? undefined : 'password-hint'}
                autoComplete={!enabled ? 'off' : mode === 'login' ? 'current-password' : 'new-password'}
                readOnly={locked}
                placeholder="비밀번호를 입력해 주세요"
              />
              <button
                type="button"
                className={styles.eye}
                aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'}
                onClick={() => setVisible(!visible)}
              >
                <Icon name={visible ? 'hide' : 'show'} />
              </button>
            </div>
            {mode !== 'login' && (
              <p id="password-hint" className={styles.note}>
                영문 대소문자, 숫자, 특수문자를 포함해 8자 이상 입력해 주세요.
              </p>
            )}
          </>
        )}
        {message && (
          <p className={styles.note} role="status">
            {message}
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <button className={styles.submit} type="submit" disabled={locked}>
          {busy ? '처리 중…' : submit} <Icon name="arrow" />
        </button>
      </form>
      <div className={styles.switch}>
        {mode === 'login' ? (
          <>
            아직 계정이 없으신가요?
            <button disabled={busy} onClick={() => change('signup')}>
              회원가입
            </button>
          </>
        ) : (
          <button disabled={busy} onClick={() => change('login')}>
            로그인으로 돌아가기
          </button>
        )}
      </div>
      {!enabled ? (
        <p className={styles.preview}>
          {access === 'preview'
            ? '실제 로그인과 메일 발송은 비활성화되어 있어요.'
            : '지금은 로그인을 사용할 수 없어요.'}
        </p>
      ) : (
        (mode === 'login' || mode === 'signup') && (
          <details className={styles.info}>
            <summary>계정 정보 이용 안내</summary>
            <p>
              로그인하면 이름과 이메일로 MY LENS 계정을 만들어요. 동네·관심 종목·대출 유형 등은 직접 저장할
              때만 동기화돼요. 금액과 금리는 이 기기에만 남아요.
            </p>
          </details>
        )
      )}
    </div>
  );
}
