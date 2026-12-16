'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { GlanceArt } from './GlanceArt';
import { Mascot, mascotFor } from './Mascot';
import { PeopleDots } from './MomentViews';
import { MomentClock } from './MomentViews';
import { SKY_KEY } from './SkySync';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { GLANCES, MOMENTS, resolveFormat, resultTitle, type Glance, type GlanceId, type Moment } from '../lib/moments';
import { toShares, type Shares } from '../lib/distribution';
import { fetchOnboardingDistribution, recordOnboardingChoice } from '@/shared/lib/api/onboardingApi';
import { getVoterId } from '@/shared/lib/device/voterId';
import { PERSONAS } from '../lib/personas';
import { euro } from '../lib/korean';
import { clearChoice, markOnboardingCompleted, readChoice, saveChoice, saveFormat } from '@/shared/lib/onboardingStorage';

// 홈 지면 위 소개 영역(2026-12-16) — /start에 숨어 있던 두 가지 선택을 홈 밖으로 꺼냈다.
//  왼쪽 "언제" = 하루의 틈 장면 4개(라이프사이클). 누르면 그 장면을 고른 채 /start 두 번째 질문부터 이어진다(?m=장면 id).
//  오른쪽 "어떻게" = 형태 4개. 누르면 오늘의 1면 기사를 그 형태로 바로 연다(formatHref, 없으면 /start).
// 둘은 서로 묶지 않고 따로 고른다. 톤은 홈 지면(먹색·회색 선·직각)에 맞춘다.
const INK = '#111111';
const META = '#666666';
const HAIR = '#d9d7d0';

// 형태 순서 = 기사 페이지 탭 순서(?v=1~4). 그림은 /start 두 번째 질문의 형태 그림(GlanceArt).
const FORMATS: { glance: GlanceId; name: string; desc: string }[] = [
  { glance: 'text', name: '레터', desc: '제목과 글로 결론부터 읽기' },
  { glance: 'comic', name: '웹툰', desc: '컷으로 넘겨 보기' },
  { glance: 'sound', name: '팟캐스트', desc: '귀로 듣기' },
  { glance: 'video', name: '영상', desc: '자막과 그래픽으로 훑기' },
];

// 실제 응답 분포(서버 집계, 기기당 최신 1건). 표본이 기준(서버 min_sample) 미만이면 숨긴다.
function useDistribution() {
  const [d, setD] = useState<{ shares: Shares; total: number } | null>(null);
  useEffect(() => {
    let alive = true;
    fetchOnboardingDistribution().then((r) => {
      const shares = toShares(r);
      if (alive && shares && r) setD({ shares, total: r.total });
    });
    return () => {
      alive = false;
    };
  }, []);
  return [d, setD] as const;
}

// 이전에 /start를 마친 사람 — 저장된 장면·유형. 서버 HTML과 어긋나지 않게 마운트 후에 읽는다.
function useSavedChoice() {
  const [c, setC] = useState<{ moment: Moment; glance: Glance } | null>(null);
  useEffect(() => {
    const raw = readChoice();
    const moment = MOMENTS.find((m) => m.id === raw?.moment);
    const glance = GLANCES.find((g) => g.id === raw?.glance);
    if (moment && glance) void Promise.resolve().then(() => setC({ moment, glance }));
  }, []);
  return [c, () => setC(null)] as const;
}

const FIRST_OF: Record<GlanceId, string> = { text: '글부터', comic: '그림부터', sound: '소리부터', video: '영상부터' };

// 투표판 선택지 하나 — 형태 화면 그림 + 이름. 고르면 흰 면으로 바뀌고 체크가 켜진다. pct가 있으면(고른 뒤) 응답 비율을 이름 밑에 보여 준다.
function Option({ on, tone, art, title, pct, onPick }: { on: boolean; tone: GlanceId; art: ReactNode; title: string; pct?: number; onPick: () => void }) {
  return (
  <li>
    <button type="button" className="mpk-a" data-stage={tone} aria-pressed={on} onClick={onPick}>
      <span className="mpk-chk" aria-hidden>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="mpk-art">{art}</span>
      <span className="mpk-t">{title}</span>
      <span className="mpk-n">{pct === undefined ? '\u00a0' : `${pct}%`}</span>
    </button>
  </li>
);
}

const FOLD_KEY = 'home-vote-folded';

type PreviewFn = () => Promise<{ subject: string; html: string } | null>;
type SubscribeFn = (email: string, hour: number) => Promise<{ ok: true } | { ok: false; message: string }>;

// 장면별 기본 받는 시각. 메일 구독 API가 8~20시만 받으므로 그 범위로 맞춘다(출근길 7시대 → 8시, 자기 전 → 20시).
const DEFAULT_HOUR: Record<string, number> = { walk: 8, lunch: 12, 'commute-home': 18, bed: 20 };
// 빠른 선택 — 네 장면의 대표 시각. 내 장면 시각이 기본으로 골라져 있고, 그 밖의 시각은 '다른 시간'에서 고른다.
const QUICK: { hour: number; scene: string }[] = [
  { hour: 8, scene: '출근길' },
  { hour: 12, scene: '점심' },
  { hour: 18, scene: '퇴근길' },
  { hour: 20, scene: '자기 전' },
];
const hourLabel = (h: number) => (h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`);

// 희망 시각 직접 입력(지금 발송은 레터 발행 시점이라 시각은 저장만 됨 — 시각 맞춤 발송은 준비 중) — 오전/오후 토글 + 숫자 직접 입력(−/+ 와 키보드 ↑↓도). 메일 API가 정시·8~20시만 받으므로 그 범위로 맞춘다.
function TimeField({ hour, active, onChange }: { hour: number; active: boolean; onChange: (h: number) => void }) {
  const pm = hour >= 12;
  const h12 = hour > 12 ? hour - 12 : hour;
  const [draft, setDraft] = useState<string | null>(null);
  const [warn, setWarn] = useState('');
  const clamp = (h: number) => Math.min(20, Math.max(8, h));
  const commit = (raw: string, isPm = pm) => {
    const n = parseInt(raw, 10);
    setDraft(null);
    if (Number.isNaN(n) || n < 1 || n > 12) { setWarn('1~12 사이 숫자로 적어 주세요'); return; }
    const h24 = isPm ? (n === 12 ? 12 : n + 12) : n === 12 ? 12 : n;
    const c = clamp(h24);
    setWarn(c !== h24 ? `${hourLabel(c)}로 맞췄어요 · 오전 8시~오후 8시 사이에 보낼 수 있어요` : '');
    onChange(c);
  };
  const step = (d: number) => { setWarn(''); onChange(clamp(hour + d)); };
  return (
    <div className={`mpk-tf${active ? ' on' : ''}`}>
      <span className="mpk-tf-k">직접 입력</span>
      <div className="mpk-seg" role="radiogroup" aria-label="오전 오후">
        <button type="button" role="radio" aria-checked={!pm} onClick={() => commit(String(h12 === 12 ? 11 : h12), false)}>오전</button>
        <button type="button" role="radio" aria-checked={pm} onClick={() => commit(String(h12), true)}>오후</button>
      </div>
      <div className="mpk-step">
        <button type="button" aria-label="한 시간 앞으로" onClick={() => step(-1)} disabled={hour <= 8}>−</button>
        <input
          type="text"
          inputMode="numeric"
          maxLength={2}
          aria-label="받는 시(1~12)"
          value={draft ?? String(h12)}
          onFocus={(e) => { setDraft(String(h12)); e.currentTarget.select(); }}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setDraft(null); step(1); }
            if (e.key === 'ArrowDown') { e.preventDefault(); setDraft(null); step(-1); }
          }}
        />
        <span className="mpk-step-u">시</span>
        <button type="button" aria-label="한 시간 뒤로" onClick={() => step(1)} disabled={hour >= 20}>+</button>
      </div>
      <p className="mpk-tf-sum" aria-live="polite">{warn || <>희망 시간 <b>{hourLabel(hour)}</b></>}</p>
    </div>
  );
}

// 투표 결과 아래 '이 시간에 메일로 받기' — 이메일·시각·동의(미리 체크하지 않음). 신청하면 확인 메일이 가고, 확인해야 발송이 시작된다.
function MailBox({ momentId, onSubscribe, onPreview }: { momentId: string; onSubscribe: SubscribeFn; onPreview?: PreviewFn }) {
  const [mail, setMail] = useState<{ subject: string; html: string } | null | undefined>(undefined);
  const dlgRef = useRef<HTMLDialogElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let alive = true;
    if (onPreview) void onPreview().then((m) => { if (alive) setMail(m); });
    return () => { alive = false; };
  }, [onPreview]);
  const [email, setEmail] = useState('');
  const [hour, setHour] = useState(DEFAULT_HOUR[momentId] ?? 8);
  const [custom, setCustom] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' } | { kind: 'error'; message: string }>({ kind: 'idle' });
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  if (state.kind === 'done') {
    return (
      <div className="mpk-mail" role="status">
        <p className="mpk-mail-h">확인 메일을 보냈어요</p>
        <p className="mpk-mail-d">{email.trim()} 메일함에서 확인 버튼을 누르면, 새 레터가 나올 때마다 보내 드려요. 고른 시간({hourLabel(hour)})에 맞춰 보내는 기능은 준비 중이에요.</p>
      </div>
    );
  }
  return (
    <form
      className="mpk-mail"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid || !consent || state.kind === 'busy') return;
        setState({ kind: 'busy' });
        trackEvent('home_mail_subscribe', { moment: momentId, hour });
        const r = await onSubscribe(email.trim(), hour);
        setState(r.ok ? { kind: 'done' } : { kind: 'error', message: r.message });
      }}
    >
      {/* 오른쪽 칸: 받을지 묻고, 시각(기본은 내 장면 시각 — 눌러야 바꾸는 칸이 열림)·이메일·동의. */}
      <div className="mpk-ask-col">
        <div className="mpk-ask-h">
          <p className="mpk-ask">새 레터, 메일로 받아 보실래요?</p>
          {onPreview && mail !== null && (
            <button type="button" className="mpk-pv-btn" disabled={!mail} onClick={() => { dlgRef.current?.showModal(); trackEvent('home_mail_preview', { moment: momentId }); }}>
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M2.4 4.2L8 8.6l5.6-4.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
              이렇게 와요 · 미리 보기
            </button>
          )}
        </div>
        <button type="button" className={`mpk-when${timeOpen ? ' on' : ''}`} aria-expanded={timeOpen} onClick={() => setTimeOpen(!timeOpen)}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 4.8V8l2.2 1.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          희망 시간 <b>{hourLabel(hour)}</b>
          <span className="mpk-when-x">{timeOpen ? '닫기' : '시간 바꾸기'}</span>
        </button>
        {timeOpen && (
          <div className="mpk-tpanel">
            <div className="mpk-time" role="radiogroup" aria-label="자주 쓰는 시각">
              {QUICK.map((q) => (
                <button key={q.hour} type="button" role="radio" aria-checked={!custom && hour === q.hour} className="mpk-tc" onClick={() => { setCustom(false); setHour(q.hour); }}>
                  <b>{hourLabel(q.hour)}</b>
                  <span>{q.scene}</span>
                </button>
              ))}
            </div>
            <TimeField hour={hour} active={custom} onChange={(h) => { setCustom(true); setHour(h); }} />
          </div>
        )}
        <div className="mpk-mail-row">
          <input ref={emailRef} type="email" inputMode="email" autoComplete="email" placeholder="이메일 주소" aria-label="이메일 주소" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={!valid || !consent || state.kind === 'busy'}>{state.kind === 'busy' ? '신청 중…' : '받아 보기'}</button>
        </div>
        <label className="mpk-mail-c">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span><b>[필수]</b> 레터 메일 수신 동의 · <Link href="/privacy" target="_blank">개인정보처리방침</Link></span>
        </label>
        <p className="mpk-mail-n">{state.kind === 'error' ? state.message : '지금은 새 레터가 나오면 바로 보내요 · 희망 시간 맞춤은 준비 중 · 언제든 수신 해지'}</p>
      </div>
      {/* 메일 미리보기 모달 — 화면 가운데. <dialog>가 포커스 가두기·Esc 닫기를 맡는다. 바깥을 눌러도 닫힌다. */}
      <dialog ref={dlgRef} className="mpk-dlg" aria-label="메일 미리보기" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        {mail && (
          <div className="mpk-dlg-in">
            <div className="mpk-dlg-head">
              <span className="mpk-pv-av" aria-hidden>L</span>
              <span className="mpk-pv-m">
                <span className="mpk-pv-top"><b>LENS 레터</b><span>새 레터가 나오면</span></span>
                <span className="mpk-pv-s">{mail.subject.replace(/^\[테스트\]\s*/, '').replace(/^\[AI LENS 레터\]\s*/, '')}</span>
              </span>
              <button type="button" className="mpk-dlg-x" aria-label="닫기" onClick={() => dlgRef.current?.close()}>×</button>
            </div>
            <iframe title="메일 미리보기 본문" sandbox="" srcDoc={mail.html.replace(/<div[^>]*>테스트 메일이에요\.[^<]*<\/div>/, '')} />
            <div className="mpk-dlg-foot">
              <span>최근 레터로 만든 예시예요</span>
              <button type="button" onClick={() => { dlgRef.current?.close(); emailRef.current?.focus(); }}>이렇게 받을게요</button>
            </div>
          </div>
        )}
      </dialog>
    </form>
  );
}

export function MomentPicker({ formatHref, onSubscribe, onPreview }: { /** '이렇게 와요' 메일 미리보기(레터 API). */ onPreview?: PreviewFn; /** 형태 i(0~3)로 오늘의 1면을 여는 주소. 없으면 /start로 보낸다. */ formatHref?: (i: number) => string; /** 메일 구독 신청(FeedPage가 레터 구독 API를 넘긴다). 없으면 메일 칸을 숨긴다. */ onSubscribe?: SubscribeFn }) {
  const [dist, setDist] = useDistribution();
  const [saved, resetSaved] = useSavedChoice();
  const [pickM, setPickM] = useState<Moment['id'] | null>(null);
  // 홈 배경 하늘 — 고른(없으면 저장된) 시간대를 <html data-sky>로 알린다. 색은 SkyBackdrop이 칠하고, 홈을 벗어나면 되돌린다.
  const sky = pickM ?? saved?.moment.id ?? null;
  useEffect(() => {
    if (!sky) return;
    document.documentElement.dataset.sky = sky;
    // 고를 때마다 하늘의 물결 띠가 한 번 크게 일렁이게 a/b를 번갈아 바꾼다(같은 값이면 애니메이션이 다시 시작되지 않는다).
    document.documentElement.dataset.skyPulse = document.documentElement.dataset.skyPulse === 'a' ? 'b' : 'a';
    // 기사 상세 등 다른 화면에서도 같은 하늘을 쓰도록 이 기기에 기억한다(SkySync가 읽는다). 홈을 벗어나도 되돌리지 않는다.
    try {
      window.localStorage.setItem(SKY_KEY, sky);
    } catch {
      // 저장소 접근 불가 — 이 화면에서만 적용된다.
    }
  }, [sky]);
  // 접기·펼치기 — 기본은 펼침. 접은 상태는 이 기기에 기억한다(서버 HTML과 어긋나지 않게 마운트 후 읽음).
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(FOLD_KEY) === '1') void Promise.resolve().then(() => setFolded(true));
    } catch {
      // 저장소 접근 불가 — 펼친 채로 둔다.
    }
  }, []);
  const toggleFold = () => {
    const next = !folded;
    setFolded(next);
    trackEvent('home_vote_fold', { folded: next });
    try {
      window.localStorage.setItem(FOLD_KEY, next ? '1' : '0');
    } catch {
      // 무시
    }
  };
  const [pickG, setPickG] = useState<GlanceId | null>(null);
  const pickMoment = (id: Moment['id']) => {
    setPickM(id);
    trackEvent('home_moment_select', { moment: id });
  };
  // 질문은 한 번에 하나씩 보여 주고 화살표·점으로 넘긴다(정보량을 줄이려고). 0 = 질문 1, 1 = 질문 2.
  const [qStep, setQStep] = useState<0 | 1 | 2>(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const go = (n: 0 | 1 | 2) => {
    setDir(n > qStep ? 1 : -1);
    setQStep(n);
  };
  const touch = useRef<{ x: number; y: number } | null>(null);
  // 두 질문에 모두 답하면 /start 결과와 같은 처리 — 투표 집계에 더하고(기기당 최신 1건), 내 선택·형식을 저장해 다음 방문 개인화에 쓴다.
  useEffect(() => {
    const m = MOMENTS.find((x) => x.id === pickM);
    const g = GLANCES.find((x) => x.id === pickG);
    if (!m || !g) return;
    const f = resolveFormat(m, g).formatIndex;
    saveFormat(f);
    saveChoice({ moment: m.id, glance: g.id });
    markOnboardingCompleted();
    trackEvent('onboarding_result', { moment: m.id, glance: g.id, format: f, source: 'home' });
    const voterId = getVoterId();
    if (!voterId) return;
    let alive = true;
    recordOnboardingChoice(voterId, m.id, g.id).then((r) => {
      const shares = toShares(r);
      if (alive && shares && r) setDist({ shares, total: r.total });
    });
    return () => {
      alive = false;
    };
  }, [pickM, pickG, setDist]);

  if (saved) {
    const f = resolveFormat(saved.moment, saved.glance).formatIndex;
    const share = dist?.shares.situation[saved.moment.id];
    return (
      <section className="mpk-me" aria-label="내 뉴스 습관">
        <style>{`
          .mpk-me { margin-bottom: clamp(26px, 3.6vw, 38px); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px 24px; align-items: center; padding: 14px 0; border-top: 2px solid ${INK}; border-bottom: 1px solid ${INK}; }
          .mpk-me-art { display: flex; gap: 8px; }
          .mpk-me-art svg { width: 120px; height: auto; border: 1px solid ${HAIR}; background: #fbfaf6; }
          .mpk-me-k { font-size: 11px; font-weight: 700; letter-spacing: .16em; color: ${META}; }
          .mpk-me-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.2vw, 26px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; }
          .mpk-me-d { margin: 4px 0 0; font-size: 13px; color: #444; word-break: keep-all; }
          .mpk-me-cta { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
          .mpk-me-go { display: inline-flex; align-items: center; height: 38px; padding: 0 16px; background: ${INK}; color: #fbfaf6; font-size: 14px; font-weight: 700; text-decoration: none; }
          .mpk-me-re { background: none; border: none; padding: 0; font-size: 12.5px; font-weight: 600; color: ${META}; cursor: pointer; border-bottom: 1px solid ${HAIR}; }
          .mpk-me-re:hover { color: ${INK}; border-bottom-color: ${INK}; }
          @media (max-width: 760px) { .mpk-me { grid-template-columns: 1fr; } .mpk-me-art svg { width: 96px; } .mpk-me-cta { flex-direction: row; align-items: center; justify-content: space-between; } }
        `}</style>
        <div className="mpk-me-art" aria-hidden>
          <Mascot name={mascotFor(saved.moment.id, saved.glance.id)} height={132} />
        </div>
        <div>
          <span className="mpk-me-k">내 뉴스 습관</span>
          <p className="mpk-me-h">{resultTitle(saved.moment, saved.glance)}</p>
          <p className="mpk-me-d">
            {saved.moment.tag} · 오늘 지면은 {FORMATS[f].name}로 열어 드려요.
            {share !== undefined && dist ? ` 응답 ${dist.total}명 중 ${share}%가 같은 때 뉴스를 봐요.` : ''}
          </p>
        </div>
        <div className="mpk-me-cta">
          <Link href={formatHref ? formatHref(f) : '/start'} className="mpk-me-go" onClick={() => trackEvent('home_saved_go', { format: f })}>
            오늘 1면 {FORMATS[f].name}로 보기 →
          </Link>
          <button
            type="button"
            className="mpk-me-re"
            onClick={() => {
              clearChoice();
              resetSaved();
              trackEvent('home_saved_reset', {});
            }}
          >
            다시 고르기
          </button>
        </div>
      </section>
    );
  }

  const both = pickM && pickG ? { m: MOMENTS.find((x) => x.id === pickM)!, g: GLANCES.find((x) => x.id === pickG)! } : null;
  // 투표판 — 질문 두 개를 홈에서 따로 고른다. 선택지마다 지금까지의 응답 비율(실데이터)을 막대로 보여 주고, 둘 다 고르면 결과로 간다.
  // 아래 한 줄 행동 막대 — 질문 1·2에서 같이 쓴다. 고르기 전에는 '다음'이 흐리게 잠기고, 고르면 포인트색으로 켜진다.
  // 언제·무엇부터를 한 화면에서 고른다. 둘 다 고르면 결과가 열린다(고른 뒤에도 바로 넘기지 않는다).
  const nextLabel = !pickM ? '언제인지 먼저 골라 주세요' : !pickG ? '무엇부터 보는지 골라 주세요' : '결과 보기';
  const actions = (
    <div className="mpk-actions">
      <span style={{ minWidth: 72 }} aria-hidden />
      <button type="button" className="mpk-next" disabled={!both} onClick={() => go(2)}>{nextLabel} →</button>
    </div>
  );
  // 모바일 쓸어넘기기 — 왼쪽으로 쓸면 다음(고른 뒤), 오른쪽으로 쓸면 이전. 세로 스크롤과 구분하려고 가로가 훨씬 클 때만 반응한다.
  const onTouchStart = (e: React.TouchEvent) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t || qStep === 2) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
    if (dx < 0 && both) go(2);
  };

  return (
    <section className="mpk" aria-label="뉴스 습관 투표" data-folded={folded} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <style>{`
        .mpk { margin-bottom: clamp(26px, 3.6vw, 38px); display: grid; grid-template-columns: minmax(0, 1fr); }
        .mpk-bar2 { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; padding: 8px 4px 8px 0; border-bottom: 1px solid ${HAIR}; font-size: 12.5px; color: color-mix(in srgb, var(--sky-ink, ${META}) 74%, transparent); }
        .mpk-bar2-t b { color: ${INK}; font-weight: 800; letter-spacing: .02em; }
        .mpk-bar2-q { color: #444; }
        .mpk[data-folded='true'] .mpk-bar2 { margin-bottom: 0; }
        .mpk-ask-link { margin-left: auto; margin-right: 10px; font-size: 12.5px; font-weight: 700; color: #3d70de; text-decoration: none; white-space: nowrap; }
        .mpk-ask-link:hover { text-decoration: underline; text-underline-offset: 3px; }
        .mpk-fold { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 1px solid #d5dbe6; border-radius: 999px; background: #fff; font: inherit; font-size: 12px; font-weight: 700; color: #4b5563; cursor: pointer; }
        .mpk-fold:hover { border-color: #b8c6e4; color: ${INK}; }
                .mpk-bar2-r { display: flex; align-items: center; gap: 8px; }
        .mpk-head { padding-bottom: 10px; }
        /* 아래 한 줄 행동 막대 — 이전 · 단계 점 · 다음. 시선이 질문 → 선택지 → 다음으로 한 방향(아래)으로 흐르게 한다. */
        .mpk-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; }
        .mpk-back { min-width: 72px; padding: 8px 12px; border: none; border-radius: 999px; background: none; font: inherit; font-size: 13px; font-weight: 700; color: var(--sky-ink, ${INK}); opacity: .65; cursor: pointer; text-align: left; transition: opacity .15s ease, background .15s ease, transform .15s ease; }
        .mpk-back:hover { opacity: 1; background: rgba(255,255,255,.55); transform: translateX(-2px); }
        .mpk-steps { display: flex; align-items: center; gap: 6px; }
        .mpk-step { width: 7px; height: 7px; border-radius: 999px; background: rgba(90,100,125,.3); transition: width .35s cubic-bezier(.3,1.4,.5,1), background .3s ease; }
        .mpk-step.on { width: 22px; background: var(--sky-accent); }
        /* 넘길 때 새 질문이 옆에서 미끄러져 들어온다(data-dir: 1 다음, -1 이전). 모바일은 좌우로 쓸어서도 넘긴다. */
        .mpk-col[data-dir='1'], .mpk-res[data-dir='1'] { animation: mpk-in-r .38s cubic-bezier(.2,.8,.2,1) both; }
        .mpk-col[data-dir='-1'], .mpk-res[data-dir='-1'] { animation: mpk-in-l .38s cubic-bezier(.2,.8,.2,1) both; }
        @keyframes mpk-in-r { from { opacity: 0; transform: translateX(36px); } to { opacity: 1; transform: none; } }
        @keyframes mpk-in-l { from { opacity: 0; transform: translateX(-36px); } to { opacity: 1; transform: none; } }
        .mpk-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: .16em; color: color-mix(in srgb, var(--sky-ink, ${META}) 74%, transparent); }
        .mpk-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(19px, 2vw, 23px); font-weight: 800; letter-spacing: -0.02em; color: var(--sky-ink, ${INK}); word-break: keep-all; }
        .mpk-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
        .mpk-a { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; padding: 8px 8px 12px; border: none; border-radius: 16px; background: rgba(255,255,255,.5); color: ${INK}; text-align: left; font: inherit; cursor: pointer; transition: background .18s ease; }
        /* 형태마다 무대 색이 다르다 — 글은 종이, 그림은 복숭아, 소리는 하늘, 영상은 민트. 색만 봐도 어떤 형태인지 구분된다. */
        [data-stage='text'] { --stage: #f6f0e1; }
        [data-stage='comic'] { --stage: #ffe7da; }
        [data-stage='sound'] { --stage: #d9eafd; }
        [data-stage='video'] { --stage: #d5eee7; }
        [data-stage='none'] { --stage: #e8eef9; }
        /* 카드는 하늘(SkyBackdrop)과 같은 빛 아래 놓인다 — 그림자·윗변 빛·그림 위 색조·선택 포인트가 시간대 색을 따른다. 시간대를 고르기 전에는 변수가 투명·기본값이라 지금 모양 그대로다. */
        .mpk-a:hover { background: rgba(255,255,255,.72); }
        /* 고른 카드는 윤곽선 대신 흰 면과 시간대 색 그림자로 떠오른다(체크 표시가 선택을 알려 준다). */
        .mpk-a[aria-pressed='true'] { background: #fff; }
        .mpk-a:focus-visible { outline: 2px solid #5b8def; outline-offset: 2px; }
        .mpk-chk { position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--sky-accent); color: #fff; opacity: 0; transform: scale(.6); transition: opacity .18s ease, transform .18s ease; }
        .mpk-a[aria-pressed='true'] .mpk-chk { opacity: 1; transform: scale(1); }
        @media (prefers-reduced-motion: reduce) { .mpk-a, .mpk-chk { transition: none; } .mpk-a:hover { transform: none; } }
        .mpk-art { position: relative; display: flex; justify-content: center; padding: 8px 6px; border-radius: 12px; background: var(--stage); }
        .mpk-art::after { content: ''; position: absolute; inset: 0; border-radius: 11px; background: var(--sky-wash); mix-blend-mode: multiply; opacity: .6; pointer-events: none; transition: opacity .3s ease; }
        .mpk-a[aria-pressed='true'] .mpk-art::after { opacity: 1; }
        .mpk-art svg { width: 100%; max-width: 62px; height: auto; }
        .mpk-t { margin: 8px 2px 0; text-align: center; font-size: 13px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.35; word-break: keep-all; }
        /* 한 장의 도면: 왼쪽 무대(펭귄) + 오른쪽(하루 시계 + 작은 선택지 넷). 전부 면 색만 쓴다. */
        .mpk-q2 { --stage: #e8eef9; display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: 14px; align-items: stretch; }
        .mpk-stage { position: relative; display: flex; align-items: flex-end; justify-content: center; min-height: 360px; padding: 12px 8px 0; border-radius: 22px; background: var(--stage); overflow: hidden; transition: background .35s ease; }
        .mpk-stage::after { content: ''; position: absolute; inset: 0; background: var(--sky-wash); mix-blend-mode: multiply; opacity: .5; pointer-events: none; }
        .mpk-pg { display: flex; align-items: flex-end; justify-content: center; max-width: 100%; transform-origin: 50% 100%; animation: mpk-pop .6s cubic-bezier(.3,1.5,.4,1) both; }
        @keyframes mpk-pop { from { opacity: 0; transform: translate(-18px, 40px) scale(.6); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .mpk-pg { animation: none; } }
        .mpk-explain { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
        .mpk-fq { padding: 12px 14px 8px; border-radius: 20px; background: rgba(255,255,255,.6); }
        .mpk-fq-h { margin: 0 0 8px; font-size: 13px; font-weight: 800; color: var(--sky-ink, ${INK}); }
        .mpk-fq-d { margin: 6px 2px 0; min-height: 18px; font-size: 12.5px; color: ${META}; word-break: keep-all; }
        .mpk-fq-people { margin-top: 2px; }
        .mpk-fq-people .mv-dots { margin-top: 6px; max-width: 100%; }
        .mpk-fq-cap { margin: 6px 2px 4px; font-size: 12.5px; color: #6b7280; }
        .mpk-fq-cap b { font-family: 'Noto Serif KR', serif; font-size: 17px; color: var(--sky-accent); margin-right: 2px; }
        .mpk-res-h { display: flex; align-items: center; gap: 16px; }
        .mpk-n { display: block; margin-top: 4px; font-size: 11.5px; color: ${META}; }
        .mpk-res { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 16px 28px; align-items: start; margin-top: 18px; padding: 20px 22px; border: 1px solid #e3e8f2; border-radius: 16px; background: #fff; }
        .mpk-res > div:first-child { align-self: center; }
        .mpk-rt { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.1vw, 24px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; word-break: keep-all; }
        .mpk-rl { margin: 6px 0 0; font-size: 13px; line-height: 1.65; color: #4b5563; word-break: keep-all; }
        .mpk-hint { grid-column: 1 / -1; width: fit-content; max-width: 100%; margin: 16px auto 0; padding: 6px 14px; border-radius: 999px; background: rgba(255,255,255,.62); text-align: center; font-size: 13px; color: #4b5563; word-break: keep-all; }
        .mpk-mail { padding-left: 28px; border-left: 1px solid #eef1f6; }
        .mpk-ask-h { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; }
        .mpk-pv-btn { display: inline-flex; align-items: center; gap: 5px; padding: 4px 2px; border: none; background: none; font: inherit; font-size: 12.5px; font-weight: 700; color: #3d70de; cursor: pointer; }
        .mpk-pv-btn:hover { text-decoration: underline; text-underline-offset: 3px; }
        .mpk-pv-btn:disabled { color: #9ca3af; cursor: default; }
        .mpk-next { padding: 8px 16px; border: none; border-radius: 999px; background: var(--sky-accent); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; transition: filter .15s ease, transform .15s ease, background .2s ease, color .2s ease; }
        .mpk-next:disabled { background: rgba(255,255,255,.6); color: #6b7280; cursor: default; transform: none; filter: none; }
        .mpk-next:hover { filter: brightness(.93); transform: translateX(2px); }
        .mpk-next:focus-visible { outline: 2px solid #5b8def; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { .mpk-next, .mpk-step, .mpk-back { transition: none; } .mpk-col, .mpk-res { animation: none !important; } }
        .mpk-dlg { position: fixed; inset: 0; margin: auto; width: min(640px, calc(100vw - 32px)); height: fit-content; max-height: calc(100vh - 48px); padding: 0; border: none; border-radius: 18px; background: #fff; box-shadow: 0 24px 60px -12px rgba(17,24,39,.35); }
        .mpk-dlg::backdrop { background: rgba(17,24,39,.45); backdrop-filter: blur(2px); }
        .mpk-dlg[open] { animation: mpk-pop .18s ease; }
        @keyframes mpk-pop { from { opacity: 0; transform: translateY(8px) scale(.98); } }
        .mpk-dlg-in { display: flex; flex-direction: column; height: min(760px, calc(100vh - 48px)); }
        .mpk-dlg-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid #eef1f6; }
        .mpk-dlg-x { flex-shrink: 0; width: 32px; height: 32px; border: none; border-radius: 50%; background: #f3f4f6; font-size: 20px; line-height: 1; color: #4b5563; cursor: pointer; }
        .mpk-dlg-in iframe { flex: 1; width: 100%; border: 0; background: #f8fafc; }
        .mpk-dlg-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-top: 1px solid #eef1f6; font-size: 12px; color: #8b95a5; }
        .mpk-dlg-foot button { height: 38px; padding: 0 18px; border: none; border-radius: 10px; background: #5b8def; color: #fff; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
        @media (prefers-reduced-motion: reduce) { .mpk-dlg[open] { animation: none; } }
        .mpk-when { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; padding: 6px 10px; border: 1px solid #d5dbe6; border-radius: 999px; background: #fff; font: inherit; font-size: 13px; color: #374151; cursor: pointer; }
        .mpk-when b { color: #3d70de; }
        .mpk-when-x { margin-left: 4px; padding-left: 8px; border-left: 1px solid #e3e8f2; font-size: 12px; font-weight: 700; color: #6b7280; }
        .mpk-when:hover, .mpk-when.on { border-color: #5b8def; }
        .mpk-tpanel { margin-top: 8px; padding: 10px; border: 1px solid #e3e8f2; border-radius: 12px; background: #fbfcfe; }
        .mpk-tpanel .mpk-time { margin-top: 0; }
        .mpk-mail-h { margin: 0; font-size: 14px; font-weight: 800; color: ${INK}; }
        .mpk-mail-d { margin: 6px 0 0; font-size: 13px; line-height: 1.6; color: #444; word-break: keep-all; }
        .mpk-time { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }
        .mpk-tc { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 7px 4px; border: 1px solid #d5dbe6; border-radius: 10px; background: #fff; font: inherit; cursor: pointer; transition: border-color .15s ease, background .15s ease; }
        .mpk-tc b { font-size: 13px; font-weight: 700; color: ${INK}; white-space: nowrap; }
        .mpk-tc span { font-size: 11px; color: #8b95a5; }
        .mpk-tc:hover { border-color: #b8c6e4; }
        .mpk-tc[aria-checked='true'] { border-color: #5b8def; background: #f4f7fe; box-shadow: 0 0 0 3px rgba(91,141,239,.12); }
        .mpk-tc[aria-checked='true'] b { color: #3d70de; }
        .mpk-tc-more b { color: #4b5563; }
        .mpk-tc-in { gap: 2px; padding: 5px 4px; cursor: text; }
        .mpk-tc-in span { order: -1; }
        .mpk-tc-in input { width: 100%; max-width: 104px; border: none; background: transparent; font: inherit; font-size: 13px; font-weight: 700; color: ${INK}; text-align: center; }
        .mpk-tc-in input:focus { outline: none; }
        .mpk-tc-in.on, .mpk-tc-in:focus-within { border-color: #5b8def; background: #f4f7fe; box-shadow: 0 0 0 3px rgba(91,141,239,.12); }
        .mpk-tc-in.on input { color: #3d70de; }
        .mpk-tf { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; margin-top: 8px; padding: 8px 10px; border: 1px dashed #d5dbe6; border-radius: 12px; background: #fbfcfe; transition: border-color .15s ease, background .15s ease; }
        .mpk-tf.on { border-style: solid; border-color: #5b8def; background: #f4f7fe; }
        .mpk-tf-k { font-size: 12px; font-weight: 700; color: #4b5563; }
        .mpk-seg { display: inline-flex; padding: 2px; border-radius: 9px; background: #eef1f6; }
        .mpk-seg button { padding: 4px 10px; border: none; border-radius: 7px; background: transparent; font: inherit; font-size: 12.5px; font-weight: 700; color: #6b7280; cursor: pointer; }
        .mpk-seg button[aria-checked='true'] { background: #fff; color: #3d70de; box-shadow: 0 1px 2px rgba(17,24,39,.12); }
        .mpk-step { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid #d5dbe6; border-radius: 9px; background: #fff; }
        .mpk-step button { width: 26px; height: 26px; border: none; border-radius: 7px; background: transparent; font: inherit; font-size: 16px; line-height: 1; color: #4b5563; cursor: pointer; }
        .mpk-step button:hover:not(:disabled) { background: #eef1f6; }
        .mpk-step button:disabled { color: #c7ccd6; cursor: default; }
        .mpk-step input { width: 30px; height: 26px; border: none; background: transparent; font: inherit; font-family: 'Noto Serif KR', serif; font-size: 16px; font-weight: 700; color: ${INK}; text-align: right; }
        .mpk-step input:focus { outline: none; color: #3d70de; }
        .mpk-step-u { padding-right: 4px; font-size: 13px; color: #4b5563; }
        .mpk-tf-sum { flex: 1; min-width: 150px; margin: 0; text-align: right; font-size: 12.5px; color: #374151; }
        .mpk-tf-sum b { color: #3d70de; }
        .mpk-pv-k, .mpk-ask { margin: 0 0 6px; font-size: 12px; font-weight: 700; color: #4b5563; }
        .mpk-ask { margin: 0; font-size: 14px; font-weight: 800; color: ${INK}; }
                .mpk-pv-av { flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 50%; background: ${INK}; color: #fff; font-family: 'Noto Serif KR', serif; font-size: 14px; font-weight: 800; }
        .mpk-pv-m { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .mpk-pv-top { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: #8b95a5; }
        .mpk-pv-top b { color: ${INK}; font-weight: 700; }
        .mpk-pv-s { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 13px; color: #374151; }
        .mpk-sum { margin: 8px 0 0; font-size: 12.5px; color: #374151; }
        .mpk-sum b { color: #3d70de; }
        .mpk-tsel-unused { height: 100%; min-height: 44px; padding: 0 8px; border: 1px solid #5b8def; border-radius: 10px; background: #f4f7fe; font: inherit; font-size: 13px; font-weight: 700; color: #3d70de; }
        .mpk-mail-row { display: flex; gap: 6px; margin-top: 8px; }
        .mpk-mail-row select, .mpk-mail-row input { height: 38px; padding: 0 10px; border: 1px solid #d5dbe6; border-radius: 10px; background: #fff; font: inherit; font-size: 13.5px; color: ${INK}; }
        .mpk-mail-row input { flex: 1; min-width: 0; }
        .mpk-mail-row select:focus, .mpk-mail-row input:focus { outline: none; border-color: #5b8def; box-shadow: 0 0 0 3px rgba(91,141,239,.14); }
        .mpk-mail-row button { height: 38px; padding: 0 14px; border: none; border-radius: 10px; background: #5b8def; color: #fff; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .mpk-mail-row button:disabled { background: #c9d6f2; cursor: default; }
        .mpk-mail-c { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 12px; color: #555; cursor: pointer; }
        .mpk-mail-c a { color: #555; }
        .mpk-mail-n { margin: 6px 0 0; font-size: 11.5px; line-height: 1.55; color: #8b95a5; word-break: keep-all; }
                @media (max-width: 480px) { .mpk-time { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mpk-tf-sum { text-align: left; } }
        @keyframes dc-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .dc-bar { transform-origin: left center; animation: dc-grow .7s cubic-bezier(.22,.8,.22,1) both; }
        @media (prefers-reduced-motion: reduce) { .dc-bar { animation: none; } }
        @media (max-width: 1000px) {
          .mpk { grid-template-columns: 1fr; row-gap: 22px; }
          .mpk-q2 { grid-template-columns: 1fr; }
          .mpk-stage { min-height: 260px; }
          .mpk-stage .mascot { height: 236px !important; }
            .mpk-res { grid-template-columns: 1fr; margin-top: 0; }
          .mpk-mail { padding-left: 0; border-left: none; padding-top: 14px; border-top: 1px solid #eef1f6; }
          .mpk-ask-col { margin-top: 14px; }
        }
        @media (max-width: 560px) {
          .mpk-bar2-q { display: none; }
          .mpk-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .mpk-q2 { grid-template-columns: 1fr; }
          .mpk-stage { min-height: 230px; }
          .mpk-stage .mascot { height: 214px !important; }
          .mpk-res-h { flex-direction: column; align-items: flex-start; }
        }
      `}</style>

      <div className="mpk-bar2">
        <span className="mpk-bar2-t">
          <b>뉴스 습관 투표</b>
          {dist ? ` · ${dist.total}명 참여` : ''}
          {folded && <span className="mpk-bar2-q"> — 뉴스, 주로 언제 보게 되나요?</span>}
        </span>
        <div className="mpk-bar2-r">
          <Link href="/chat" className="mpk-ask-link">질문하기 →</Link>
          <button type="button" className="mpk-fold" aria-expanded={!folded} onClick={toggleFold}>
            {folded ? '펼치기' : '접기'}
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden style={{ transform: folded ? 'none' : 'rotate(180deg)', transition: 'transform .2s ease' }}><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>
      {!folded && (
      <>
      {qStep === 0 && (
      <div className="mpk-col" data-dir={dir}>
        <div className="mpk-head">
          <span className="mpk-k">뉴스 습관 · 언제, 무엇부터</span>
          <p className="mpk-h">뉴스는 주로 언제 보고, 무엇부터 보나요?</p>
        </div>
        {/* 한 장의 도면 — 왼쪽은 펭귄 무대(고른 시간대 장면 + 고른 형태 활동이 합쳐진 모습), 오른쪽은 하루 시계(언제) + 작은 선택지 넷(무엇부터). 둘 다 골라야 결과가 열린다. */}
        {(() => {
          const cur = GLANCES.find((g) => g.id === pickG);
          return (
            <div className="mpk-q2" data-stage={pickG ?? 'none'}>
              <div className="mpk-stage" aria-hidden>
                <div key={mascotFor(pickM, pickG)} className="mpk-pg"><Mascot name={mascotFor(pickM, pickG)} height={320} /></div>
              </div>
              <div className="mpk-explain">
                <MomentClock pickM={pickM} onPick={pickMoment} dist={dist} compact />
                <div className="mpk-fq">
                  <p className="mpk-fq-h">그때 먼저 눈이 가는 건?</p>
                  <ul className="mpk-list">
                    {GLANCES.map((g) => (
                      <Option
                        key={g.id}
                        on={pickG === g.id}
                        tone={g.id}
                        art={<GlanceArt id={g.id} size={56} />}
                        title={g.label}
                        pct={pickG ? dist?.shares.glance[g.id] : undefined}
                        onPick={() => {
                          // 바로 넘기지 않는다 — 다른 선택지도 눌러 볼 수 있게 하고, 아래 버튼으로 넘어간다.
                          setPickG(g.id);
                          trackEvent('home_glance_select', { glance: g.id });
                        }}
                      />
                    ))}
                  </ul>
                  <p className="mpk-fq-d" aria-live="polite">{cur ? cur.hint : '\u00a0'}</p>
                  {/* 고른 형태를 100명 중 몇 명이 같은 걸 먼저 보는지 사람 점 20개로 — 시계 쪽 설명 카드와 같은 표현. */}
                  {cur && (
                    <div key={cur.id} className="mpk-fq-people">
                      <PeopleDots pct={dist?.shares.glance[cur.id]} />
                      <p className="mpk-fq-cap">
                        {dist ? <><b>{dist.shares.glance[cur.id]}%</b> · {dist.total}명 중 나처럼 {FIRST_OF[cur.id]} 봐요</> : '응답 모으는 중'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
        {actions}
      </div>
      )}

      {/* 내 결과 — 두 질문에 모두 답하면 한 줄 띠로: 왼쪽 유형·설명, 오른쪽 '이 시간에 메일로 받기'. 답하기 전엔 안내 한 줄만. */}
      {qStep === 2 && both ? (() => {
        const r = resolveFormat(both.m, both.g);
        const name = FORMATS[r.formatIndex].name;
        return (
          <div className="mpk-res" aria-live="polite" data-dir={dir}>
            <div className="mpk-res-h">
              <Mascot name={mascotFor(both.m.id, both.g.id)} height={168} />
              <div>
              <span className="mpk-k">내 결과 · {both.m.tag}</span>
              <p className="mpk-rt">{resultTitle(both.m, both.g)}</p>
              <p className="mpk-rl">{PERSONAS[both.m.id][both.g.id].life} {r.reason ? `다만 ${r.reason} ${name}${euro(name)} 보여드릴게요.` : `${name}${euro(name)} 보여드릴게요.`}</p>
              </div>
            </div>
            {onSubscribe && <MailBox key={both.m.id} momentId={both.m.id} onSubscribe={onSubscribe} onPreview={onPreview} />}
          </div>
        );
      })() : qStep === 2 ? (
        <p className="mpk-hint" aria-live="polite">두 질문에 모두 답하면 여기에 결과가 나와요.</p>
      ) : null}
      {qStep === 2 && (
        <div className="mpk-actions">
          <button type="button" className="mpk-back" onClick={() => go(0)}>← 다시 고르기</button>
          <span style={{ minWidth: 72 }} />
        </div>
      )}
      </>
      )}
    </section>
  );
}
