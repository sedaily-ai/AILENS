'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { MomentArt } from './MomentArt';
import { GlanceArt } from './GlanceArt';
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

// 투표 결과 카드 — /start 결과 화면 DistributionCard와 같은 모양(연한 둥근 카드, 파란 막대, 내 것 강조 + '· 나').
// 고르기 전에도 막대는 보이고, 고르면 위에 그림 + 큰 퍼센트 한 줄 결론이 붙는다.
const BLUE = '#5b8def';
const FIRST: Record<GlanceId, string> = { text: '글부터', comic: '그림부터', sound: '소리부터', video: '영상부터' };
function VoteCard({ title, rows, mine, total, tail }: { title: string; rows: { id: string; label: string; pct?: number }[]; mine: string | null; total?: number; tail: string }) {
  const me = rows.find((r) => r.id === mine);
  return (
    <section aria-label={title} style={{ boxSizing: 'border-box', marginTop: 10, padding: '14px 16px 14px', borderRadius: 14, background: '#f8fafc', border: '1px solid #eef1f6', textAlign: 'left' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
        <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: '#374151', wordBreak: 'keep-all' }}>
          {me && me.pct !== undefined ? (
            <>
              <span style={{ fontFamily: '"Noto Serif KR", serif', fontSize: 18, fontWeight: 700, color: BLUE, marginRight: 3 }}>{me.pct}%</span>
              {tail}
            </>
          ) : (
            title
          )}
        </p>
        <span style={{ flexShrink: 0, fontSize: 11.5, color: '#9ca3af' }}>{total ? `${total}명 응답` : '응답 모으는 중'}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {rows.map((r, i) => {
          const on = r.id === mine;
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 60, fontSize: 12.5, fontWeight: on ? 700 : 500, color: on ? '#0f172a' : '#6b7280' }}>{r.label}</span>
              <span style={{ flex: 1, height: 9, borderRadius: 5, background: '#e8edf5', overflow: 'hidden' }}>
                <span className="dc-bar" style={{ display: 'block', width: `${r.pct ?? 0}%`, height: '100%', borderRadius: 5, background: on ? BLUE : '#b8c6e4', animationDelay: `${i * 0.06}s` }} />
              </span>
              <span style={{ width: 54, fontSize: 12.5, fontWeight: on ? 700 : 500, color: on ? BLUE : '#8b95a5', textAlign: 'right' }}>
                {r.pct === undefined ? '—' : `${r.pct}%${on ? ' · 나' : ''}`}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// 투표판 선택지 하나 — 그림, 이름, 설명. 고르면 아래 막대 카드와 같은 파랑(테두리·옅은 바탕·체크).
function Option({ on, art, title, desc, onPick }: { on: boolean; art: ReactNode; title: string; desc: string; onPick: () => void }) {
  return (
  <li>
    <button type="button" className="mpk-a" aria-pressed={on} onClick={onPick}>
      <span className="mpk-chk" aria-hidden>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="mpk-art">{art}</span>
      <span className="mpk-t">{title}</span>
      <span className="mpk-d">{desc}</span>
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
    return () => {
      delete document.documentElement.dataset.sky;
    };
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
  // 질문은 한 번에 하나씩 보여 주고 화살표·점으로 넘긴다(정보량을 줄이려고). 0 = 질문 1, 1 = 질문 2.
  const [qStep, setQStep] = useState<0 | 1 | 2>(0);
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
          <MomentArt id={saved.moment.id} size={120} />
          <GlanceArt id={FORMATS[f].glance} size={120} />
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
  return (
    <section className="mpk" aria-label="뉴스 습관 투표" data-folded={folded}>
      <style>{`
        .mpk { margin-bottom: clamp(26px, 3.6vw, 38px); display: grid; grid-template-columns: minmax(0, 1fr); }
        .mpk-qnav { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .mpk-qbtn { width: 36px; height: 36px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #d5dbe6; border-radius: 50%; background: #fff; color: #4b5563; cursor: pointer; transition: border-color .15s ease, color .15s ease, opacity .15s ease; }
        .mpk-qbtn:hover:not(:disabled) { border-color: #5b8def; color: #3d70de; }
        .mpk-qbtn:disabled { opacity: .35; cursor: default; }
        .mpk-qdots { display: flex; align-items: center; gap: 8px; }
        .mpk-qdot { width: 8px; height: 8px; padding: 0; border: none; border-radius: 999px; background: #d5dbe6; cursor: pointer; transition: width .2s ease, background .2s ease; }
        .mpk-qdot[aria-current='true'] { width: 22px; background: #5b8def; }
        .mpk-qlabel { font-size: 12px; font-weight: 700; color: #6b7280; white-space: nowrap; }
        .mpk-bar2 { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; padding: 8px 4px 8px 0; border-bottom: 1px solid ${HAIR}; font-size: 12.5px; color: ${META}; }
        .mpk-bar2-t b { color: ${INK}; font-weight: 800; letter-spacing: .02em; }
        .mpk-bar2-q { color: #444; }
        .mpk[data-folded='true'] .mpk-bar2 { margin-bottom: 0; }
        .mpk-fold { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 1px solid #d5dbe6; border-radius: 999px; background: #fff; font: inherit; font-size: 12px; font-weight: 700; color: #4b5563; cursor: pointer; }
        .mpk-fold:hover { border-color: #b8c6e4; color: ${INK}; }
                .mpk-head { padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid ${HAIR}; }
        .mpk-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: .16em; color: ${META}; }
        .mpk-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(19px, 2vw, 23px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; word-break: keep-all; }
        .mpk-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
        .mpk-a { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; padding: 8px 8px 10px; border: 1px solid ${HAIR}; border-radius: 12px; background: #fbfaf6; color: ${INK}; text-align: left; font: inherit; cursor: pointer; transition: border-color .18s ease, background .18s ease, box-shadow .18s ease, transform .18s ease; }
        .mpk-a:hover { border-color: #b8c6e4; transform: translateY(-1px); box-shadow: 0 6px 16px -10px rgba(61,112,222,.35); }
        .mpk-a[aria-pressed='true'] { border-color: #5b8def; background: #f4f7fe; box-shadow: 0 0 0 3px rgba(91,141,239,.14); }
        .mpk-a[aria-pressed='true'] .mpk-art { border-bottom-color: #dbe6fb; }
        .mpk-a:focus-visible { outline: 2px solid #5b8def; outline-offset: 2px; }
        .mpk-chk { position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: #5b8def; color: #fff; opacity: 0; transform: scale(.6); transition: opacity .18s ease, transform .18s ease; }
        .mpk-a[aria-pressed='true'] .mpk-chk { opacity: 1; transform: scale(1); }
        @media (prefers-reduced-motion: reduce) { .mpk-a, .mpk-chk { transition: none; } .mpk-a:hover { transform: none; } }
        .mpk-art { display: flex; justify-content: center; padding: 4px 0 8px; border-bottom: 1px solid ${HAIR}; }
        .mpk-art svg { width: 100%; max-width: 128px; height: auto; }
        .mpk-t { margin: 10px 2px 0; font-size: 14px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.35; word-break: keep-all; }
        .mpk-d { margin: 4px 2px 0; font-size: 12px; line-height: 1.5; color: ${META}; word-break: keep-all; flex: 1; }
        .mpk-n { display: block; margin-top: 4px; font-size: 11.5px; color: ${META}; }
        .mpk-res { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 16px 28px; align-items: start; margin-top: 18px; padding: 20px 22px; border: 1px solid #e3e8f2; border-radius: 16px; background: #fff; }
        .mpk-res > div:first-child { align-self: center; }
        .mpk-rt { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.1vw, 24px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; word-break: keep-all; }
        .mpk-rl { margin: 6px 0 0; font-size: 13px; line-height: 1.65; color: #4b5563; word-break: keep-all; }
        .mpk-hint { grid-column: 1 / -1; margin: 16px 0 0; text-align: center; font-size: 13px; color: #8b95a5; word-break: keep-all; }
        .mpk-mail { padding-left: 28px; border-left: 1px solid #eef1f6; }
        .mpk-ask-h { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; }
        .mpk-pv-btn { display: inline-flex; align-items: center; gap: 5px; padding: 4px 2px; border: none; background: none; font: inherit; font-size: 12.5px; font-weight: 700; color: #3d70de; cursor: pointer; }
        .mpk-pv-btn:hover { text-decoration: underline; text-underline-offset: 3px; }
        .mpk-pv-btn:disabled { color: #9ca3af; cursor: default; }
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
            .mpk-res { grid-template-columns: 1fr; margin-top: 0; }
          .mpk-mail { padding-left: 0; border-left: none; padding-top: 14px; border-top: 1px solid #eef1f6; }
          .mpk-ask-col { margin-top: 14px; }
        }
        @media (max-width: 560px) {
          .mpk-bar2-q { display: none; }
          .mpk-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
      `}</style>

      <div className="mpk-bar2">
        <span className="mpk-bar2-t">
          <b>뉴스 습관 투표</b>
          {dist ? ` · ${dist.total}명 참여` : ''}
          {folded && <span className="mpk-bar2-q"> — 뉴스, 주로 언제 보게 되나요?</span>}
        </span>
        <button type="button" className="mpk-fold" aria-expanded={!folded} onClick={toggleFold}>
          {folded ? '펼치기' : '접기'}
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden style={{ transform: folded ? 'none' : 'rotate(180deg)', transition: 'transform .2s ease' }}><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {!folded && (
      <>
      <nav className="mpk-qnav" aria-label="질문 넘기기">
        <button type="button" className="mpk-qbtn" aria-label="이전 질문" disabled={qStep === 0} onClick={() => setQStep(0)}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="mpk-qdots">
          {[0, 1, 2].map((i) => (
            <button key={i} type="button" className="mpk-qdot" aria-label={i < 2 ? `질문 ${i + 1}로 이동` : '결과 보기'} aria-current={qStep === i} disabled={i === 2 && !both} onClick={() => setQStep(i as 0 | 1 | 2)} />
          ))}
          <span className="mpk-qlabel">{qStep < 2 ? `질문 ${qStep + 1} / 2` : '결과'}</span>
        </div>
        <button type="button" className="mpk-qbtn" aria-label="다음" disabled={qStep === 2 || (qStep === 1 && !both)} onClick={() => setQStep((qStep + 1) as 1 | 2)}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </nav>
      {qStep === 0 && (
      <div className="mpk-col">
        <div className="mpk-head">
          <span className="mpk-k">질문 1 · 언제</span>
          <p className="mpk-h">뉴스, 주로 언제 보게 되나요?</p>
        </div>
        <ul className="mpk-list">
          {MOMENTS.map((m) => (
            <Option
              key={m.id}
              on={pickM === m.id}
              art={<MomentArt id={m.id} size={150} />}
              title={m.tag.replace(/^#/, '')}
              desc={m.scene}
              onPick={() => {
                setPickM(m.id);
                // 답하면 다음으로: 질문 2가 비었으면 질문 2, 둘 다 찼으면 결과.
                setQStep(pickG ? 2 : 1);
                trackEvent('home_moment_select', { moment: m.id });
              }}
            />
          ))}
        </ul>
        <VoteCard title="다들 언제 뉴스를 볼까요" rows={MOMENTS.map((m) => ({ id: m.id, label: m.short, pct: dist?.shares.situation[m.id] }))} mine={pickM} total={dist?.total} tail="가 나처럼 이때 봐요" />
      </div>

      )}
      {qStep === 1 && (
      <div className="mpk-col">
        <div className="mpk-head">
          <span className="mpk-k">질문 2 · 무엇부터</span>
          <p className="mpk-h">그때 뉴스를 열면, 무엇이 먼저 보이나요?</p>
        </div>
        <ul className="mpk-list">
          {GLANCES.map((g) => (
            <Option
              key={g.id}
              on={pickG === g.id}
              art={<GlanceArt id={g.id} size={150} />}
              title={g.label}
              desc={g.hint}
              onPick={() => {
                setPickG(g.id);
                // 질문 2를 고르면 질문 1이 찼으면 결과, 아니면 질문 1로.
                setQStep(pickM ? 2 : 0);
                trackEvent('home_glance_select', { glance: g.id });
              }}
            />
          ))}
        </ul>
        <VoteCard title="다들 무엇부터 볼까요" rows={GLANCES.map((g) => ({ id: g.id, label: FIRST[g.id], pct: dist?.shares.glance[g.id] }))} mine={pickG} total={dist?.total} tail={pickG ? `가 나처럼 ${FIRST[pickG]} 봐요` : ''} />
      </div>
      )}

      {/* 내 결과 — 두 질문에 모두 답하면 한 줄 띠로: 왼쪽 유형·설명, 오른쪽 '이 시간에 메일로 받기'. 답하기 전엔 안내 한 줄만. */}
      {qStep === 2 && both ? (() => {
        const r = resolveFormat(both.m, both.g);
        const name = FORMATS[r.formatIndex].name;
        return (
          <div className="mpk-res" aria-live="polite">
            <div>
              <span className="mpk-k">내 결과 · {both.m.tag}</span>
              <p className="mpk-rt">{resultTitle(both.m, both.g)}</p>
              <p className="mpk-rl">{PERSONAS[both.m.id][both.g.id].life} {r.reason ? `다만 ${r.reason} ${name}${euro(name)} 보여드릴게요.` : `${name}${euro(name)} 보여드릴게요.`}</p>
            </div>
            {onSubscribe && <MailBox key={both.m.id} momentId={both.m.id} onSubscribe={onSubscribe} onPreview={onPreview} />}
          </div>
        );
      })() : (
        <p className="mpk-hint" aria-live="polite">{qStep === 2 && !both ? '두 질문에 모두 답하면 여기에 결과가 나와요.' : pickM || pickG ? '남은 질문 하나만 고르면, 나에게 맞는 형태와 메일 받기가 여기에 나와요.' : '두 질문에 답하면, 나에게 맞는 형태와 메일 받기가 여기에 나와요. 정답은 없어요.'}</p>
      )}
      </>
      )}
    </section>
  );
}
