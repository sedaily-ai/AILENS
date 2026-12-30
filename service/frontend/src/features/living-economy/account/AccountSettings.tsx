'use client';
// 계정에 저장된 내용 보기·삭제·연결 해제(2026-12-20 정리). 첫 화면(v4, lib/v4/template.html) 계정 창의 "저장 내용·연결 해제"에서 온다.
// 이전 판의 "게스트 설정 가져오기"는 v4 조건 이름(district·stockCode 등)과 맞지 않아 대출 유형만 옮겨졌다. 이전은 첫 화면 계정 창에서 한다.
import Link from 'next/link';
import { LIVING_HOME } from '@/shared/constants/living';
import { accountRequest } from './accountRequest';
import { useEffect, useState } from 'react';

interface Me {
  displayName: string | null;
  email: string | null;
  createdAt?: string;
}
const LABEL: Record<string, string> = {
  region: '동네',
  housingType: '주거 형태',
  interests: '관심 종목·집 볼 동네',
  loanType: '대출 유형',
  applyhomeInterest: '청약 관심',
  hasCar: '차량',
  incomeBand: '소득 구간',
  assetBand: '자산 구간',
};
const LOAN: Record<string, string> = { variable: '변동금리', fixed: '고정금리', none: '대출 없음' };
const wrap: React.CSSProperties = { maxWidth: 560, margin: '0 auto', padding: '32px 20px', lineHeight: 1.6 };
const btn: React.CSSProperties = {
  padding: '8px 14px',
  borderRadius: 10,
  border: '1px solid #c8d2e6',
  background: 'transparent',
  cursor: 'pointer',
  font: 'inherit',
};

export default function MemoryPage() {
  const [state, setState] = useState<'loading' | 'unavailable' | 'guest' | 'user' | 'error'>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [conditions, setConditions] = useState<{ key: string; value: unknown }[]>([]);
  const [msg, setMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const read = (path: string) => accountRequest(path, { cache: 'no-store', signal: controller.signal });
    (async () => {
      const status = await read('/api/auth/status');
      if (!status.ok) throw new Error();
      if (!(await status.json()).available) {
        setState('unavailable');
        return;
      }
      const r = await read('/api/me');
      if (r.status === 401) {
        setState('guest');
        return;
      }
      if (!r.ok) throw new Error();
      const user = await r.json();
      if (!user?.userId) throw new Error();
      const res = await read('/api/me/conditions').catch(() => null);
      if (res?.status === 401) {
        setState('guest');
        return;
      }
      const rows = res?.ok ? await res.json().catch(() => null) : null;
      if (controller.signal.aborted) return;
      setMe(user);
      if (Array.isArray(rows) && rows.every((c) => c && typeof c.key === 'string' && 'value' in c))
        setConditions(rows);
      else setLoadFailed(true);
      setState('user');
    })().catch(() => {
      if (!controller.signal.aborted) setState('error');
    });
    return () => controller.abort();
  }, []);

  const show = (k: string, v: unknown) => {
    if (k === 'loanType' && typeof v === 'string') return LOAN[v] ?? v;
    if (k === 'interests' && Array.isArray(v))
      return v
        .map(String)
        .map((x) =>
          x.startsWith('company:') ? '종목 ' + x.slice(8) : x.startsWith('housing:') ? '집 ' + x.slice(8) : x,
        )
        .join(', ');
    return typeof v === 'string' ? v : JSON.stringify(v);
  };
  async function update(action: 'remove' | 'logout' | 'withdraw', key = '') {
    if (busy) return;
    setBusy(true);
    setMsg('');
    const path =
      action === 'logout'
        ? '/api/auth/logout'
        : action === 'withdraw'
          ? '/api/me'
          : '/api/me/conditions/' + encodeURIComponent(key);
    const r = await accountRequest(path, { method: action === 'logout' ? 'POST' : 'DELETE' }).catch(
      () => null,
    );
    if (r?.status === 204) {
      if (action !== 'remove') {
        try {
          sessionStorage.removeItem('mylens-v4-sync-asked');
        } catch {}
        location.replace('/mylens');
        return;
      }
      setConditions((prev) => prev.filter((c) => c.key !== key));
      setMsg('계정에서 삭제했어요. 이 기기의 조건은 그대로 있어요.');
    } else if (r?.status === 401) {
      setMe(null);
      setConditions([]);
      setState('guest');
      setMsg('로그인이 만료됐어요. 다시 로그인해 주세요.');
    } else {
      const code = r ? (await r.json().catch(() => null))?.code : null;
      const verb = { remove: '삭제', logout: '로그아웃', withdraw: '연결을 해제' }[action];
      setMsg(
        code === 'reauth_required'
          ? '로그아웃하고 다시 로그인한 뒤 10분 안에 연결을 해제해 주세요.'
          : verb + '하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
      );
    }
    setBusy(false);
    setConfirmDelete(false);
  }

  return (
    <main style={wrap}>
      <p>
        <a href={LIVING_HOME}>← MY LENS로 돌아가기</a>
      </p>
      <h1>내 계정</h1>
      {state === 'loading' ? <p>확인하고 있어요.</p> : null}
      {state === 'error' || (loadFailed && state === 'user') ? (
        <p role="alert">
          {state === 'error' ? '계정을' : '저장된 조건을'} 확인하지 못했어요.{' '}
          <button type="button" style={btn} onClick={() => location.reload()}>
            다시 확인
          </button>
        </p>
      ) : null}
      {state === 'unavailable' ? <p>지금은 로그인을 쓸 수 없어요. 조건은 이 기기에 저장돼요.</p> : null}
      {state === 'guest' ? (
        <>
          <p>AI LENS 이메일 계정으로 로그인하면 고른 조건을 다른 기기에서도 쓸 수 있어요.</p>
          <p>
            <Link href="/mylens/login">이메일로 로그인</Link> ·{' '}
            <Link href="/mylens/login?mode=signup">회원가입</Link>
          </p>
        </>
      ) : null}
      {state === 'user' && me ? (
        <>
          <p>
            <b>{me.displayName || '이름 없음'}</b>
            {me.email ? ' · ' + me.email : ''}
          </p>
          <h2>계정에 저장된 조건</h2>
          {loadFailed ? null : conditions.length === 0 ? (
            <p>저장된 조건이 없어요. 첫 화면의 계정 버튼에서 이 기기 조건을 저장할 수 있어요.</p>
          ) : (
            <ul>
              {conditions.map((c) => (
                <li key={c.key}>
                  {LABEL[c.key] ?? c.key}: {show(c.key, c.value)}{' '}
                  <button type="button" disabled={busy} style={btn} onClick={() => update('remove', c.key)}>
                    삭제
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="subtle">
            금액(대출 잔액·금리·환전 금액·목표가)은 계정에 저장하지 않고 이 기기에만 있어요.
          </p>
          <p>
            <button type="button" disabled={busy} style={btn} onClick={() => update('logout')}>
              로그아웃
            </button>
          </p>
          <h2>MY LENS 연결 해제</h2>
          <p>
            MY LENS에 저장한 계정 정보와 조건·설정이 삭제되며 복구할 수 없어요. AI LENS 계정과 이 기기에
            저장된 조건은 남아요.
          </p>
          {confirmDelete ? (
            <p>
              <button
                type="button"
                disabled={busy}
                style={{ ...btn, borderColor: '#c0392b', color: '#c0392b' }}
                onClick={() => update('withdraw')}
              >
                삭제하고 연결 해제
              </button>{' '}
              <button type="button" disabled={busy} style={btn} onClick={() => setConfirmDelete(false)}>
                취소
              </button>
            </p>
          ) : (
            <p>
              <button type="button" disabled={busy} style={btn} onClick={() => setConfirmDelete(true)}>
                연결 해제하기
              </button>
            </p>
          )}
        </>
      ) : null}
      {msg ? <p role="status">{msg}</p> : null}
    </main>
  );
}
