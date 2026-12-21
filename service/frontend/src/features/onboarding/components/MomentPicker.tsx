'use client';

import { josa } from '@/shared/lib/content/josa';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GlanceObject } from './GlanceObject';
import { Mascot, mascotFor, SCENE_OF_MOMENT } from './Mascot';
import { SKY_KEY } from './SkySync';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { GLANCES, MOMENTS, resolveFormat, resultTitle, type Glance, type GlanceId, type Moment } from '../lib/moments';
import { toShares, type Shares } from '../lib/distribution';
import { fetchOnboardingDistribution, recordOnboardingChoice } from '@/shared/lib/api/onboardingApi';
import { getVoterId } from '@/shared/lib/device/voterId';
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


// 투표 결과를 대화 화면에 넘기는 주소 조각 — 홈에서 본 통계도 같이 넘겨 대화 화면이 같은 인포그래픽을 이어서 보여 준다.
function voteQuery(m: string, g: string, dist: ReturnType<typeof useDistribution>[0]): string {
  const pm = dist?.shares.situation[m as Moment['id']];
  const pg = dist?.shares.glance[g as GlanceId];
  const qs = new URLSearchParams({ m, g });
  if (dist && pm !== undefined && pg !== undefined) {
    qs.set('pm', String(pm));
    qs.set('pg', String(pg));
    qs.set('n', String(dist.total));
    qs.set('sm', MOMENTS.map((x) => dist.shares.situation[x.id]).join(','));
    qs.set('sg', GLANCES.map((x) => dist.shares.glance[x.id]).join(','));
  }
  return qs.toString();
}

const FOLD_KEY = 'home-vote-folded';

const ASK_CHIPS = ['환율 왜 올랐어?', '전세대출 금리 영향', '오늘 중요한 것 2가지'];

/** 홈에서 캐릭터를 골랐을 때 질문창이 그 캐릭터에게 묻는 모양으로 바뀐다(조립은 widgets/FeedPage). */
/** 투표의 마지막 질문(말투) 선택지 — 고르면 그 말투에 맞는 캐릭터를 추천한다. 조립하는 쪽이 만든다. */
export interface ToneOption { id: string; label: string; hint: string; pick: AskAs; hook: string; bg: string; voice?: string }
export interface AskAs { id: string; nickname: string; image: string; greet: string; chips: string[] }

// 대화 입력 — 범용 AI 서비스의 입력창처럼 큰 둥근 상자(여러 줄) + 추천 질문 칩. 보내면 /chat 에서 이어진다.
function AskBar({ flow, voting, voteQs, as, lead }: { /** 질문창 왼쪽에 놓을 캐릭터 선택 버튼(조립하는 쪽이 만든다). */ lead?: ReactNode; as?: AskAs; flow?: boolean; /** 투표를 아직 마치지 않은 상태 — 대화 입구를 한 걸음 뒤로 물리고 안내를 바꾼다. */ voting?: boolean; /** 투표를 마친 경우 대화 화면에 같이 넘길 결과(주소 조각). */ voteQs?: string }) {
  const router = useRouter();
  const [text, setText] = useState('');
  // 하단 질문창(dock) — 이 입력창이 화면 위로 지나가면 화면 아래에 작게 붙는다. 지면을 읽다가 바로 물을 수 있게(2026-12-21, 하단 오디오 플레이어 대체).
  // 같은 text 상태를 써서 위·아래 어디서 쓰던 글이 이어진다.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [dock, setDock] = useState(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setDock(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const go = (q: string, where: 'hero' | 'dock' | 'chip' = 'hero') => {
    const v = q.trim();
    if (!v) return;
    trackEvent('home_ask_submit', { where });
    if (as) { router.push(`/character-chat?v=room&e=${encodeURIComponent(as.id)}&via=char&t=${encodeURIComponent(v.slice(0, 200))}`); return; }
    router.push(`/chat?${voteQs ? `${voteQs}&` : ''}q=${encodeURIComponent(v)}`);
  };
  return (
    <div className={`${flow ? 'mpk-me-ask is-flow' : 'mpk-me-ask'}${voting ? ' is-voting' : ''}`}>
      <style>{`
        .mpk-me-ask { grid-column: 2 / 3; margin-top: 14px; max-width: 720px; display: flex; flex-direction: column; gap: 10px; }
        /* 저장된 홈(히어로 아래): 입력창을 글 열에 매달지 않고 히어로 양끝(마스코트~버튼)에 맞춘 별도 줄로 둔다. */
        .mpk-me .mpk-me-ask { grid-column: 1 / -1; max-width: none; margin-top: 8px; padding-top: 14px; border-top: 1px solid rgba(15,23,42,.12); }
        .mpk-me-ask.is-flow { grid-column: auto; margin-left: 62px; }
        .mpk-me-ask.is-voting .mpk-ask-chips { display: none; }

        /* 유리(반투명 + 흐림) 질감 — 뒤의 하늘색이 비쳐서 화면 분위기와 한 덩어리로 보이게 한다. */
        .mpk-ask-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .mpk-ask-chip { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 15px 0 12px; border: 1px solid rgba(255,255,255,.7); border-radius: 999px; background: rgba(255,255,255,.42); -webkit-backdrop-filter: blur(14px) saturate(1.4); backdrop-filter: blur(14px) saturate(1.4); font: inherit; font-size: 13.5px; font-weight: 600; color: ${INK}; cursor: pointer; box-shadow: 0 1px 0 rgba(255,255,255,.6) inset, 0 4px 14px -8px rgba(17,34,58,.35); transition: transform .18s ease, background .18s ease, box-shadow .18s ease; }
        .mpk-ask-chip svg { color: color-mix(in srgb, var(--sky-ink, ${INK}) 65%, transparent); flex-shrink: 0; }
        .mpk-ask-chip:hover { background: rgba(255,255,255,.78); transform: translateY(-1px); box-shadow: 0 1px 0 rgba(255,255,255,.8) inset, 0 8px 18px -8px rgba(17,34,58,.4); }
        .mpk-composer { display: flex; align-items: center; gap: 10px; min-height: 64px; padding: 10px 10px 10px 20px; border-radius: 999px; background: rgba(255,255,255,.72); -webkit-backdrop-filter: blur(22px) saturate(1.5); backdrop-filter: blur(22px) saturate(1.5); border: 1px solid rgba(255,255,255,.85); box-shadow: 0 1px 0 rgba(255,255,255,.9) inset, 0 18px 40px -18px rgba(17,34,58,.45); transition: box-shadow .2s ease, background .2s ease; }
        .mpk-composer:focus-within { background: rgba(255,255,255,.92); box-shadow: 0 0 0 4px rgba(255,255,255,.45), 0 18px 40px -16px rgba(17,34,58,.5); }
        .mpk-cwrap { position: relative; }
        .mpk-lead { position: absolute; left: 10px; top: 10px; z-index: 5; }
        .mpk-lead-gap { flex-shrink: 0; width: 50px; margin-left: -10px; }
        .mpk-composer-ic { flex-shrink: 0; display: inline-flex; color: color-mix(in srgb, var(--sky-ink, ${INK}) 70%, transparent); }
        .mpk-composer textarea { flex: 1; min-width: 0; height: 28px; min-height: 28px; border: none; resize: none; background: transparent; font: inherit; font-size: 16px; line-height: 28px; color: ${INK}; outline: none; padding: 0; overflow: hidden; }
        .mpk-composer textarea::placeholder { color: #5d6675; }
        .mpk-composer-hint { display: inline-flex; align-items: center; gap: 6px; margin: 2px 0 0 8px; font-size: 12.5px; font-weight: 600; color: color-mix(in srgb, var(--sky-ink, ${INK}) 80%, transparent); }
        .mpk-composer button { flex-shrink: 0; width: 44px; height: 44px; border: none; border-radius: 50%; background: color-mix(in srgb, var(--sky-accent, #4a7fe6) 86%, #0b1530); color: #fff;  display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: transform .15s ease, background .15s ease; }
        .mpk-composer button:hover:not(:disabled) { transform: scale(1.07); }
        .mpk-composer button:disabled { background: rgba(17,34,58,.12); color: rgba(17,34,58,.38); box-shadow: none; cursor: default; }
        @media (max-width: 760px) { .mpk-me-ask { grid-column: 1 / -1; } .mpk-me-ask.is-flow { margin-left: 0; } }
        /* 하단 질문창 — 본문 위에 떠도 지면을 덜 가리게 낮고 좁게(48px, 최대 560px). 흰 유리 + 얇은 그림자. */
        .mpk-dock { position: fixed; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom)); z-index: 60; width: min(560px, calc(100vw - 24px)); height: 48px;
          display: flex; align-items: center; gap: 8px; padding: 0 5px 0 16px; border-radius: 999px; background: rgba(255,255,255,.88);
          -webkit-backdrop-filter: blur(18px) saturate(1.4); backdrop-filter: blur(18px) saturate(1.4); border: 1px solid rgba(15,23,42,.1);
          box-shadow: 0 12px 32px -14px rgba(17,34,58,.45), 0 2px 6px -2px rgba(17,34,58,.12); transform: translateX(-50%); animation: mpk-dock-in .32s cubic-bezier(.22,.8,.22,1); }
        @keyframes mpk-dock-in { from { opacity: 0; transform: translate(-50%, 14px); } to { opacity: 1; transform: translateX(-50%); } }
        .mpk-dock:focus-within { background: #fff; box-shadow: 0 0 0 3px rgba(74,127,230,.18), 0 12px 32px -14px rgba(17,34,58,.5); }
        .mpk-dock-ic { display: inline-flex; color: #4a7fe6; flex-shrink: 0; }
        .mpk-dock input { flex: 1; min-width: 0; height: 100%; border: none; background: transparent; outline: none; font: inherit; font-size: 15px; color: ${INK}; }
        .mpk-dock input::placeholder { color: #6b7280; }
        .mpk-dock button { flex-shrink: 0; width: 38px; height: 38px; border: none; border-radius: 50%; background: #1f3a78; color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .mpk-dock button:disabled { background: rgba(17,34,58,.1); color: rgba(17,34,58,.35); cursor: default; }
        @media (max-width: 640px) { .mpk-dock input { font-size: 16px; } .mpk-dock input::placeholder { font-size: 14px; } }
        @media (prefers-reduced-motion: reduce) { .mpk-dock { animation: none; } }
      `}</style>
      <div className="mpk-ask-chips">
        {(as?.chips ?? ASK_CHIPS).map((c) => (
          <button key={c} type="button" className="mpk-ask-chip" onClick={() => go(c, 'chip')}>
            <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden><path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z" fill="currentColor" /></svg>
            {c}
          </button>
        ))}
      </div>
      <div className="mpk-cwrap" ref={wrapRef}>
      {lead && <div className="mpk-lead">{lead}</div>}
      <form
        className="mpk-composer"
        onSubmit={(e) => {
          e.preventDefault();
          go(text);
        }}
      >
        {lead ? <span className="mpk-lead-gap" aria-hidden /> : <span className="mpk-composer-ic" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 16 16"><path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z" fill="currentColor" /></svg>
        </span>}
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              go(text);
            }
          }}
          placeholder={as ? `${as.nickname}에게 물어보세요. 예) ${as.chips[0]}` : voting ? '예) 오늘 환율은 왜 올랐나요?' : '오늘 뉴스에서 궁금한 걸 물어보세요. 예) 환율 왜 올랐어?'}
          aria-label="대화로 질문하기"
        />
        <button type="submit" disabled={!text.trim()} aria-label="보내기">
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
      </form>
      </div>
      <span className="mpk-composer-hint">
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        기사 근거와 함께 답해 드려요
      </span>
      {dock && createPortal(
        <form className="mpk-dock" role="search" aria-label="하단 질문창" onSubmit={(e) => { e.preventDefault(); go(text, 'dock'); }}>
          <span className="mpk-dock-ic" aria-hidden>
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z" fill="currentColor" /></svg>
          </span>
          <input value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send"
            placeholder={as ? `${as.nickname}에게 물어보세요` : '읽다가 궁금한 걸 물어보세요'} aria-label="대화로 질문하기" />
          <button type="submit" disabled={!text.trim()} aria-label="보내기">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>,
        document.body,
      )}
    </div>
  );
}

export function MomentPicker({ formatHref, askAs, composerLead, tones, onToneChange }: { /** 말투 질문 선택지(없으면 질문 2개로 끝난다). */ tones?: ToneOption[]; /** 말투를 고르면 추천 캐릭터를, 건너뛰면 null 을 알린다. */ onToneChange?: (a: AskAs | null) => void; /** 질문창 왼쪽에 놓을 캐릭터 선택 버튼. */ composerLead?: ReactNode; /** 선택한 캐릭터 — 있으면 질문창과 인사가 그 캐릭터 기준이 된다. */ askAs?: AskAs; /** 형태 i(0~3)로 오늘의 1면을 여는 주소. 없으면 /start로 보낸다. */ formatHref?: (i: number) => string }) {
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
  // 시간대를 고르면 그 펭귄이 뒤뚱뒤뚱 왼쪽으로 걸어 나간 뒤(약 1초) 다음 질문이 들어온다. 움직임 줄이기 설정이면 바로 넘어간다.
  const [leaving, setLeaving] = useState<Moment['id'] | null>(null);
  // 말투 — 마지막 질문(선택). 고른 말투의 캐릭터를 추천한다.
  const [pickT, setPickT] = useState<string | null>(null);
  const toneAudio = useRef<HTMLAudioElement | null>(null);
  const [toneVoice, setToneVoice] = useState<string | null>(null); // 재생 중인 말투 id
  const stopVoice = () => { toneAudio.current?.pause(); toneAudio.current = null; setToneVoice(null); };
  const playVoice = (t: ToneOption) => {
    if (!t.voice) return;
    if (toneVoice === t.id) { stopVoice(); return; }
    toneAudio.current?.pause();
    const a = new Audio(t.voice);
    a.onended = () => { toneAudio.current = null; setToneVoice(null); };
    toneAudio.current = a; setToneVoice(t.id);
    a.play().catch(() => setToneVoice(null));
    trackEvent('home_tone_voice', { tone: t.id });
  };
  const [prevT, setPrevRaw] = useState(0);
  const setPrevT = (i: number) => { if (i !== prevT) stopVoice(); setPrevRaw(i); }; // 말투 질문에서 지금 미리 보는 프로필(호버·클릭)
  // 다른 프로필로 옮기거나 말투 단계를 벗어나거나 화면을 떠나면 재생을 멈춘다.
  useEffect(() => () => { toneAudio.current?.pause(); }, []);
  const hasTone = !!tones?.length;
  const answers: (string | null)[] = hasTone ? [pickM, pickG, pickT] : [pickM, pickG];
  const nAns = answers.length;
  // 이전·다음 화살표와 단계 선 — 뒤로 간 답은 기억해 두었다가(ahead) 다시 앞으로 갈 때 쓴다. 새로 고르면 지운다.
  const [ahead, setAhead] = useState<(string | null)[]>([]);
  const firstEmpty = answers.findIndex((v) => v === null);
  const step = firstEmpty === -1 ? nAns : firstEmpty;
  const full = answers.map((v, i) => v ?? ahead[i] ?? null);
  const reach = Array.from({ length: nAns + 1 }, (_, n) => full.slice(0, n).every(Boolean));
  const goTo = (n: number) => {
    if (leaving || n < 0 || n > nAns || !reach[n] || n === step) return;
    const act = full.map((v, i) => (i < n ? v : null));
    setAhead(full.map((v, i) => (i < n ? null : v)));
    setPickM((act[0] as Moment['id'] | null) ?? null);
    setPickG((act[1] as GlanceId | null) ?? null);
    setPickT(act[2] ?? null);
  };
  // 투표 영역 높이는 지금 보이는 질문 높이를 따른다 — 가장 큰 패널(말투) 높이로 고정되면 짧은 질문 아래가 크게 빈다.
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [viewH, setViewH] = useState<number | null>(null);
  useEffect(() => {
    const panel = trackRef.current?.children[step] as HTMLElement | undefined;
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setViewH(panel.offsetHeight));
    ro.observe(panel);
    return () => ro.disconnect();
  }, [step, folded]);
  const goPrev = () => goTo(step - 1);
  const goNext = () => goTo(step + 1);
  const canNext = !leaving && step < nAns && reach[step + 1];
  const pickTone = (t: ToneOption | 'skip') => {
    setAhead([]);
    if (t === 'skip') { setPickT('skip'); trackEvent('home_tone_skip', {}); return; }
    setPickT(t.id);
    onToneChange?.(t.pick);
    trackEvent('home_tone_select', { tone: t.id });
  };
  const chooseMoment = (id: Moment['id']) => {
    if (leaving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setAhead([]); pickMoment(id); return; }
    setLeaving(id);
    window.setTimeout(() => { setAhead([]); pickMoment(id); setLeaving(null); }, 1050);
  };
  // 형태를 고르면 그 펭귄이 폴짝 두 번 뛰고(약 0.6초) 다음 질문으로 넘어간다. 움직임 줄이기 설정이면 바로 넘어간다.
  const [hopG, setHopG] = useState<GlanceId | null>(null);
  const chooseGlance = (id: GlanceId) => {
    if (hopG) return;
    const go = () => { setAhead([]); setPickG(id); setHopG(null); trackEvent('home_glance_select', { glance: id }); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
    setHopG(id);
    window.setTimeout(go, 620);
  };
  const pickMoment = (id: Moment['id']) => {
    setPickM(id);
    trackEvent('home_moment_select', { moment: id });
  };
  // 대화 흐름 — 질문 1(언제) → 답 → 질문 2(무엇부터) → 답 → 결과. 단계는 고른 값에서 계산한다.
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

  // 두 번째 질문까지 답하면 마지막 답변을 읽을 시간을 준 뒤, 화면이 부드럽게 사라지며 대화 화면으로 넘어간다(홈 대화가 그대로 이어진다).
  // '지금 이어가기'를 누르면 기다리지 않고 바로 간다.
  if (saved) {
    const f = resolveFormat(saved.moment, saved.glance).formatIndex;
    const share = dist?.shares.situation[saved.moment.id];
    return (
      <section className="mpk-me" aria-label="내 뉴스 습관">
        <style>{`
          .mpk-me { margin-bottom: clamp(16px, 2.2vw, 24px); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px 24px; align-items: center; padding: 14px 0; }
          .mpk-me-art { display: flex; gap: 8px; }
          .mpk-me-art svg { width: 120px; height: auto; border: 1px solid ${HAIR}; background: #fbfaf6; }
          .mpk-me-k { font-size: 11px; font-weight: 700; letter-spacing: .16em; color: ${META}; }
          .mpk-me-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.2vw, 26px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; }
          .mpk-me-d { margin: 4px 0 0; font-size: 13px; color: #444; word-break: keep-all; }
          .mpk-me-cta { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
        .mpk-me-go { display: inline-flex; align-items: center; justify-content: center; height: 44px; padding: 0 22px; border-radius: 999px; background: color-mix(in srgb, var(--sky-accent, #4a7fe6) 86%, #0b1530); color: #fff; font-size: 14px; font-weight: 700; text-decoration: none; box-shadow: none; transition: transform .15s ease, filter .15s ease; }
          .mpk-me-go:hover { filter: brightness(1.06); }
          .mpk-me-go:hover { transform: translateY(-1px); }
          /* '다시 고르기'는 습관을 바꾸는 유일한 길이라 밑줄 글씨가 아니라 보조(외곽선) 버튼으로 — 주 버튼(검정) 바로 아래, 같은 폭. */
          .mpk-me-re { align-self: stretch; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 38px; padding: 0 16px; border-radius: 999px; background: rgba(255,255,255,.42); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgba(255,255,255,.75); font: inherit; font-size: 13px; font-weight: 700; color: ${INK}; cursor: pointer; transition: background .15s ease; }
          .mpk-me-re:hover { background: rgba(255,255,255,.8); }
          @media (max-width: 760px) { .mpk-me { grid-template-columns: 1fr; } .mpk-me-art svg { width: 96px; } .mpk-me-cta { flex-direction: row; align-items: center; justify-content: space-between; } }
        `}</style>
        <div className="mpk-me-art" aria-hidden>
          {askAs ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={askAs.image} alt="" style={{ height: 132, width: 132, borderRadius: 22, objectFit: 'cover', objectPosition: 'center 18%' }} draggable={false} />
          ) : (
            <Mascot name={mascotFor(saved.moment.id, saved.glance.id)} height={132} />
          )}
        </div>
        <div>
          <span className="mpk-me-k">내 뉴스 습관</span>
          <p className="mpk-me-h">{resultTitle(saved.moment, saved.glance)}</p>
          <p className="mpk-me-d">
            {saved.moment.tag} · 오늘 지면은 {josa(FORMATS[f].name, '로/으로')} 열어 드려요.
            {share !== undefined && dist ? ` 응답 ${dist.total}명 중 ${share}%가 같은 때 뉴스를 봐요.` : ''}
          </p>
        </div>
        <div className="mpk-me-cta">
          <Link href={formatHref ? formatHref(f) : '/start'} className="mpk-me-go" onClick={() => trackEvent('home_saved_go', { format: f })}>
            오늘 1면 {josa(FORMATS[f].name, '로/으로')} 보기 →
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
            <span aria-hidden>↺</span> 다시 고르기
          </button>
        </div>
        <AskBar as={askAs} lead={composerLead} />
      </section>
    );
  }

  const both = pickM && pickG ? { m: MOMENTS.find((x) => x.id === pickM)!, g: GLANCES.find((x) => x.id === pickG)! } : null;
  const qStep: 0 | 1 | 2 = both ? 2 : pickM ? 1 : 0;
  const curM = MOMENTS.find((x) => x.id === pickM);
  const curG = GLANCES.find((x) => x.id === pickG);

  return (
    <section className="mpk" aria-label="뉴스 습관 투표" data-folded={folded}>
      <style>{`
        .mpk { word-break: keep-all; margin-bottom: clamp(12px, 1.8vw, 18px); display: grid; grid-template-columns: minmax(0, 1fr); }
        .mpk-bar2 { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; padding: 8px 4px 8px 0; border-bottom: 1px solid ${HAIR}; font-size: 12.5px; color: color-mix(in srgb, var(--sky-ink, ${META}) 74%, transparent); }
        .mpk-bar2-t b { color: ${INK}; font-weight: 800; letter-spacing: .02em; }
        .mpk-bar2-q { color: #444; }
        .mpk[data-folded='true'] .mpk-bar2 { margin-bottom: 0; }
        .mpk-fold { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 1px solid #d5dbe6; border-radius: 999px; background: #fff; font: inherit; font-size: 12px; font-weight: 700; color: #4b5563; cursor: pointer; }
        .mpk-fold:hover { border-color: #b8c6e4; color: ${INK}; }
                .mpk-bar2-r { display: flex; align-items: center; gap: 8px; }
        .xv { width: min(760px, 100%); margin: 12px auto 0; justify-self: center; color: var(--sky-ink, ${INK}); }
        .xv-view { overflow: hidden; transition: height .45s cubic-bezier(.65, 0, .25, 1); }
        .xv-track { display: flex; align-items: flex-start; transition: transform .5s cubic-bezier(.65, 0, .25, 1); }
        .xv-panel { flex: 0 0 100%; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 4px 8px; transition: opacity .35s ease; }
        .xv-panel[aria-hidden='true'] { opacity: 0; pointer-events: none; }
        .xv-q { margin: 0; font-size: 15px; font-weight: 700; text-align: center; }
        .xv-q small { font-size: 12px; font-weight: 500; opacity: .7; }
        .xv-sub { margin: 0; font-size: 13px; opacity: .75; }
        .xv-result { justify-content: center; min-height: 150px; }
        .xr { width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; }
        .xr-k { margin: 0; font-size: 11.5px; font-weight: 800; letter-spacing: .08em; opacity: .55; }
        .xr-title { margin: 0; font-family: 'Noto Serif KR', serif; font-size: 26px; font-weight: 800; letter-spacing: -.035em; }
        .xr-sub { margin: 2px 0 16px; font-size: 12.5px; opacity: .7; }
        .xv-fold { position: absolute; right: 0; top: -2px; z-index: 6; border: 0; background: none; font: inherit; font-size: 12px; font-weight: 600; color: inherit; opacity: .5; cursor: pointer; }
        .xv-fold:hover { opacity: 1; }
        .xt { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 16px; width: 100%; max-width: 640px; text-align: left; }
        .xt-list { display: flex; flex-direction: column; gap: 8px; }
        .xv .xt-it { display: flex; align-items: center; gap: 12px; padding: 7px 14px 7px 7px; border: 0; border-radius: 99px; background: rgba(255,255,255,.5); font: inherit; color: inherit; cursor: pointer; text-align: left; outline: none; transition: background .2s ease, transform .2s ease, box-shadow .2s ease; }
        .xt-it img { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; object-position: center 16%; flex: none; }
        .xt-it b { display: block; font-size: 14px; font-weight: 800; }
        .xt-it small { font-size: 11.5px; opacity: .6; }
        .xv .xt-it.is-on, .xv .xt-it:focus-visible { background: #fff; transform: translateX(4px); box-shadow: 0 10px 22px -12px rgba(17,34,58,.5); }
        .xt-view { position: relative; min-height: 232px; border-radius: 24px; overflow: hidden; box-shadow: 0 14px 28px -18px rgba(17,34,58,.6); }
        .xt-view img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 14%; opacity: 0; transform: scale(1.04); transition: opacity .35s ease, transform .6s cubic-bezier(.2,.8,.2,1); }
        .xt-view img.is-on { opacity: 1; transform: none; }
        .xt-voice { position: absolute; top: 12px; right: 12px; z-index: 3; height: 34px; padding: 0 14px; border: 0; border-radius: 99px; background: rgba(255,255,255,.92); color: #11223a; font: inherit; font-size: 12.5px; font-weight: 800; cursor: pointer; box-shadow: 0 6px 16px -8px rgba(0,0,0,.5); transition: transform .15s ease; }
        .xt-voice:hover { transform: scale(1.05); }
        .xt-voice.is-on { background: #11223a; color: #fff; }
        .xt-shade { position: absolute; inset: 0; display: block; background: linear-gradient(transparent 45%, rgba(8,10,16,.55)); }
        .xt-say { position: absolute; left: 14px; right: 14px; bottom: 14px; margin: 0; padding: 12px 14px; border-radius: 18px; border-top-left-radius: 5px; background: rgba(255,255,255,.95); animation: xt-in .3s ease both; }
        .xt-say q { quotes: none; display: block; font-family: 'Noto Serif KR', serif; font-size: 16px; font-weight: 700; line-height: 1.45; letter-spacing: -.03em; word-break: keep-all; }
        .xt-say small { font-size: 11.5px; opacity: .55; font-weight: 600; }
        @keyframes xt-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        .xt-go { margin-top: 2px; height: 42px; padding: 0 22px; border: 0; border-radius: 99px; background: #11223a; color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; transition: transform .15s ease; }
        .xt-go:hover { transform: translateY(-1px); }
        @media (max-width: 700px) {
          .xt { grid-template-columns: 1fr; gap: 12px; }
          .xt-list { flex-direction: row; justify-content: space-between; gap: 6px; }
          .xv .xt-it { flex-direction: column; gap: 4px; padding: 4px 2px; background: none; flex: 1; border-radius: 16px; text-align: center; }
          .xv .xt-it.is-on { transform: none; background: rgba(255,255,255,.85); }
          .xt-it img { width: 52px; height: 52px; }
          .xt-it b { font-size: 11.5px; }
          .xt-it small { display: none; }
          .xt-view { min-height: 210px; }
        }
        .xv-skip { border: 0; background: none; font: inherit; font-size: 12.5px; font-weight: 600; color: inherit; opacity: .55; cursor: pointer; }
        .xv-skip:hover { opacity: 1; }
        .xr-ed { display: flex; align-items: center; gap: 12px; margin: 2px 0 14px; padding: 8px 18px 8px 8px; border-radius: 99px; background: rgba(255,255,255,.7); text-align: left; box-shadow: 0 8px 20px -12px rgba(17,34,58,.4); }
        .xr-ed img { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; object-position: center 18%; }
        .xr-ed span { display: flex; flex-direction: column; line-height: 1.25; }
        .xr-ed em { font-style: normal; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; opacity: .55; }
        .xr-ed b { font-size: 16px; font-weight: 800; }
        .xr-ed small { font-size: 12px; opacity: .7; }
        .xr-acts { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; }
        .xr .xr-go2 { font-size: 13px; font-weight: 700; color: inherit; opacity: .75; text-decoration: underline; text-underline-offset: 3px; }
        .xr .xr-go2:hover { opacity: 1; }
        .xv-steps { list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 12px auto 0; padding: 0; width: min(520px, 100%); }
        .xv .xv-st { width: 100%; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; padding: 8px 0 2px; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; opacity: .5; transition: opacity .2s ease; }
        .xv .xv-st:disabled { cursor: default; opacity: .3; }
        .xv .xv-st:hover:not(:disabled) { opacity: 1; }
        .xv .xv-st.is-on, .xv .xv-st.is-done { opacity: 1; }
        .xv-st i { display: block; width: 100%; height: 3px; border-radius: 99px; background: rgba(17,34,58,.16); position: relative; overflow: hidden; }
        .xv-st i::after { content: ''; position: absolute; inset: 0; background: var(--sky-accent, #4a7fe6); transform: scaleX(0); transform-origin: left; transition: transform .5s cubic-bezier(.65,0,.25,1); }
        .xv-st.is-on i::after, .xv-st.is-done i::after { transform: scaleX(1); }
        .xv-st.is-done i::after { opacity: .45; }
        .xv-st span { font-size: 11.5px; font-weight: 700; letter-spacing: -.01em; }
        .xr .xr-go { display: inline-flex; align-items: center; height: 42px; padding: 0 22px; border-radius: 99px; background: #11223a; color: #fff; font-size: 14px; font-weight: 700; text-decoration: none; transition: transform .15s ease; }
        .xr .xr-go:hover { transform: translateY(-1px); }
        .xr-bar { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; width: 100%; }
        .xr .xr-seg { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 2px 4px; color: inherit; text-decoration: none; opacity: .62; transition: opacity .2s ease, transform .2s ease; }
        .xr .xr-seg:hover { opacity: 1; transform: translateY(-2px); }
        .xr .xr-seg.is-mine { opacity: 1; }
        .xr-line { display: block; width: 100%; height: 4px; border-radius: 99px; background: rgba(17,34,58,.14); overflow: hidden; }
        .xr-line i { display: block; height: 100%; border-radius: 99px; background: rgba(17,34,58,.5); transform-origin: left; animation: xr-grow .9s cubic-bezier(.2,.8,.2,1) both .2s; }
        .xr-seg.is-mine .xr-line { height: 6px; }
        .xr-seg.is-mine .xr-line i { background: var(--sky-accent, #4a7fe6); }
        .xr-seg em { font-style: normal; font-size: 13px; font-weight: 700; }
        .xr-seg b { font-size: 12px; font-weight: 600; opacity: .75; }
        .xr-seg.is-mine em, .xr-seg.is-mine b { font-weight: 800; opacity: 1; }
        @keyframes xr-grow { from { transform: scaleX(0); } }
        @media (max-width: 700px) { .xr-title { font-size: 21px; } .xr-sub { font-size: 12px; } }
        @media (prefers-reduced-motion: reduce) { .xr-line i { animation: none; } }
        .xv-opts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; width: 100%; max-width: 640px; }
        .xv .xv-opt { position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 8px; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; transition: transform .25s cubic-bezier(.2,.8,.2,1), opacity .4s ease; outline: none; -webkit-tap-highlight-color: transparent; }
        .xv .xv-opt:hover:not(:disabled) { transform: translateY(-4px); }
        .xv .xv-opt:focus-visible .xv-sc { box-shadow: 0 0 0 3px rgba(255,255,255,.95); }
        .xv .xv-opt[data-off] { opacity: 0; transform: scale(.94); }
        .xv .xv-opt:disabled { cursor: default; }
        .xv-lb { text-align: center; font-size: 13.5px; font-weight: 700; }
        .xv-sc { position: relative; display: block; height: 118px; border-radius: 22px; overflow: hidden; box-shadow: 0 10px 22px -14px rgba(17,34,58,.55), inset 0 0 0 1px rgba(255,255,255,.35); }
        .xv-bg, .xv-fg { position: absolute; inset: 0; display: block; }
        /* 출근길 — 지하철 창밖으로 도시가 흘러간다 */
        .xv-sc-walk { background: linear-gradient(#bfe0f5, #eaf5fb 70%, #dfe9ef); }
        .xv-sc-walk .xv-bg { background: repeating-linear-gradient(90deg, #9db8cc 0 22px, transparent 22px 40px, #8ea9be 40px 58px, transparent 58px 92px); -webkit-mask: linear-gradient(transparent 52%, #000 52%, #000 86%, transparent 86%); mask: linear-gradient(transparent 52%, #000 52%, #000 86%, transparent 86%); background-size: 184px 100%; animation: xv-city 5s linear infinite; opacity: .75; }
        .xv-sc-walk .xv-fg { background: linear-gradient(transparent 78%, #6f8396 78%); }
        @keyframes xv-city { to { background-position-x: -184px; } }
        /* 점심 — 얼음판 위, 얼음판이 물결에 흔들린다 */
        .xv-sc-lunch { background: linear-gradient(#dff3fb, #b9e2f3 60%, #8fcbe6); }
        .xv-sc-lunch .xv-bg { inset: auto 10% 12px 10%; height: 30px; border-radius: 18px 18px 10px 10px; background: linear-gradient(#ffffff, #e3f4fb); box-shadow: 0 8px 0 -2px #bfe3f3; animation: xv-floe 3.2s ease-in-out infinite; }
        .xv-sc-lunch .xv-fg { background: repeating-linear-gradient(100deg, transparent 0 14px, rgba(255,255,255,.35) 14px 16px); -webkit-mask: linear-gradient(transparent 80%, #000); mask: linear-gradient(transparent 80%, #000); animation: xv-wave 4s linear infinite; background-size: 60px 100%; }
        @keyframes xv-floe { 50% { transform: translateY(4px) rotate(-1.2deg); } }
        @keyframes xv-wave { to { background-position-x: 60px; } }
        /* 퇴근길 — 노을 */
        .xv-sc-commute-home { background: linear-gradient(#ffb48a, #ff8f9b 55%, #d86f9a); }
        .xv-sc-commute-home .xv-bg { inset: auto auto 26px 50%; width: 46px; height: 46px; margin-left: -23px; border-radius: 50%; background: #fff1c9; box-shadow: 0 0 40px 14px rgba(255,236,170,.65); animation: xv-sun 4s ease-in-out infinite; }
        .xv-sc-commute-home .xv-fg { background: linear-gradient(transparent 76%, #8a4f86 76%); }
        @keyframes xv-sun { 50% { transform: translateY(5px); } }
        /* 자기 전 — 밤하늘, 별이 깜빡인다 */
        .xv-sc-bed { background: linear-gradient(#1a2347, #2e3a73); }
        .xv-sc-bed .xv-bg { background: radial-gradient(1.6px 1.6px at 18% 24%, #fff, transparent), radial-gradient(1.4px 1.4px at 38% 14%, #fff, transparent), radial-gradient(1.8px 1.8px at 62% 28%, #fff, transparent), radial-gradient(1.4px 1.4px at 80% 16%, #fff, transparent), radial-gradient(1.2px 1.2px at 90% 40%, #fff, transparent); animation: xv-twinkle 2.6s ease-in-out infinite; }
        .xv-sc-bed .xv-fg { background: linear-gradient(transparent 80%, #232c59 80%); }
        @keyframes xv-twinkle { 50% { opacity: .35; } }
        /* 2단계 장면 — 형태마다 그 형태가 떠오르는 배경(창밖 건물, 만화 집중선, 밤하늘 음표, 화면 빛) */
        .xv-g-text { background: linear-gradient(#cfe3f4, #eef5fb 62%, #d9cbb6 62%); }
        .xv-g-text .xv-bg { position: absolute; left: 10%; right: 10%; top: 20%; height: 34%; border-radius: 4px; background: repeating-linear-gradient(90deg, #9fb6c9 0 22px, transparent 22px 30px); opacity: .45; }
        .xv-g-comic { background: #fde3ea; }
        .xv-g-comic .xv-bg { position: absolute; inset: 0; background: radial-gradient(circle at 50% 58%, transparent 0 30%, #fff 30% 31%, transparent 31%), repeating-conic-gradient(from 0deg at 50% 58%, #ffd1dd 0 6deg, #fde3ea 6deg 12deg); }
        .xv-g-sound { background: #3c4a7a; }
        .xv-g-sound .xv-bg { position: absolute; left: 0; right: 0; bottom: 0; height: 40%; background: #46558a; }
        .xv-g-sound .xv-fg::after { content: '♪ ♫ ♪'; position: absolute; left: 12%; top: 12%; color: #ffd38a; font-size: 15px; letter-spacing: 4px; animation: xv-note 3.2s ease-in-out infinite; }
        .xv-g-video { background: #1f2433; }
        .xv-g-video .xv-bg { position: absolute; left: 12%; right: 12%; top: 12%; height: 38%; border-radius: 8px; background: #2f5a63; }
        @keyframes xv-note { 50% { transform: translateY(-5px); } }
        /* 처음 한 번 — 카드가 조금씩 어긋난 박자로 떨어진다(같은 박자로 움직이지 않게) */
        .xv-panel-g[aria-hidden='false'] .xv-opts .xv-opt { animation: xv-drop .7s cubic-bezier(.2,.9,.3,1.25) both; }
        .xv-panel-g[aria-hidden='false'] .xv-opts .xv-opt:nth-child(2) { animation-delay: .09s; }
        .xv-panel-g[aria-hidden='false'] .xv-opts .xv-opt:nth-child(3) { animation-delay: .2s; }
        .xv-panel-g[aria-hidden='false'] .xv-opts .xv-opt:nth-child(4) { animation-delay: .27s; }
        @keyframes xv-drop { from { opacity: 0; transform: translateY(-22px) rotate(-3deg); } to { opacity: 1; transform: none; } }
        .xv-obj { align-items: center; padding-bottom: 0; }
        .xv-obj svg { filter: none; transition: transform .35s cubic-bezier(.2,.9,.3,1.3); }
        .xv-opt:hover:not(:disabled) .xv-obj svg { transform: translateY(-4px) rotate(-3deg) scale(1.06); }
        .xv-opt:hover:not(:disabled) .xv-obj .xv-pen-in { animation: none; }
        @media (max-width: 560px) { .xv-obj .xv-pen-in { transform: scale(.78); } }
        /* 고르면 사물이 폴짝 두 번 */
        .xv-opt.is-hop .xv-pen-in { animation: xv-hop2 .6s cubic-bezier(.3,.7,.4,1) both; }
        .xv-opt.is-hop { opacity: 1 !important; }
        @keyframes xv-hop2 { 0% { transform: none; } 25% { transform: translateY(-16px) rotate(-6deg); } 50% { transform: none; } 72% { transform: translateY(-8px) rotate(5deg); } 100% { transform: none; } }
        @media (prefers-reduced-motion: reduce) { .xv-panel-g .xv-opts .xv-opt, .xv-g-sound .xv-fg::after { animation: none !important; } }
        /* 펭귄 — 카드 위에 서 있고, 고르면 뒤뚱뒤뚱 왼쪽으로 걸어 나간다 */
        .xv-pen { position: absolute; left: 0; right: 0; top: 0; height: 118px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 8px; pointer-events: none; z-index: 2; }
        .xv-pen-in { display: block; transform-origin: 50% 100%; }
        .xv-pen img { filter: drop-shadow(0 6px 6px rgba(17,34,58,.25)); }
        .xv-opt:hover:not(:disabled) .xv-pen-in { animation: xv-hop .5s ease-in-out; }
        @keyframes xv-hop { 40% { transform: translateY(-8px) rotate(-3deg); } }
        .xv-opt.is-leaving { z-index: 5; }
        .xv-opt.is-leaving .xv-pen { animation: xv-walk 1.05s cubic-bezier(.5,0,.8,.5) forwards; }
        .xv-opt.is-leaving .xv-pen-in { animation: xv-wob .26s ease-in-out infinite alternate; }
        .xv-opt.is-leaving .xv-sc { opacity: .0; transition: opacity .5s ease .25s; }
        .xv-opt.is-leaving .xv-lb { opacity: 0; transition: opacity .3s ease; }
        @keyframes xv-walk { to { transform: translateX(-980px); } }
        @keyframes xv-wob { from { transform: rotate(-10deg) translateY(0); } to { transform: rotate(10deg) translateY(-4px); } }
        @media (prefers-reduced-motion: reduce) { .xv-bg, .xv-fg, .xv-opt .xv-pen-in { animation: none !important; } }
        .xv-bar { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 8px; }
        .xv .xv-arrow { width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(255,255,255,.8); background: rgba(255,255,255,.65); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); color: inherit; display: inline-grid; place-items: center; padding: 0; cursor: pointer; transition: transform .15s ease, background .15s ease, opacity .2s ease; }
        .xv .xv-arrow:hover:not(:disabled) { background: #fff; transform: scale(1.08); }
        .xv .xv-arrow:disabled { opacity: .3; cursor: default; }
        @media (min-width: 900px) {
          .xv { position: relative; }
          .xv .xv-arrow { position: absolute; top: 96px; z-index: 6; }
          .xv .xv-prev { left: -8px; }
          .xv .xv-next { right: -8px; }
        }
        @media (prefers-reduced-motion: reduce) { .xv-track, .xv-panel { transition: none; } }
        .mpk-thread { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
        .mpk-me-btn { border: none; font: inherit; cursor: pointer; }
        .mpk-thread { transition: opacity .38s ease, transform .38s ease; }
        .mpk-go-row { animation: mpk-go-in .5s ease .5s both; }
        @keyframes mpk-go-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        .mpk-go { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
        .mpk-go-t { margin: 0; font-size: 15px; font-weight: 700; color: ${INK}; }
        .mpk-dots { display: inline-flex; gap: 3px; margin-left: 6px; vertical-align: middle; }
        .mpk-dots i { width: 5px; height: 5px; border-radius: 50%; background: ${META}; animation: mpk-blink 1.1s ease-in-out infinite; }
        .mpk-dots i:nth-child(2) { animation-delay: .18s; } .mpk-dots i:nth-child(3) { animation-delay: .36s; }
        @keyframes mpk-blink { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
        .mpk-go-btn { height: 34px; padding: 0 14px; border: none; border-radius: 999px; background: color-mix(in srgb, var(--sky-accent, #4a7fe6) 86%, #0b1530); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
        @media (prefers-reduced-motion: reduce) { .mpk-go-row, .mpk-dots i { animation: none; } .mpk-thread { transition: none; } }
        .mpk-clockwrap { margin-left: 62px; }
        .mpk-bot { display: flex; align-items: flex-end; gap: 10px; }
        .mpk-bub { background: rgba(255,255,255,.85); border: 1px solid ${HAIR}; border-radius: 16px; border-bottom-left-radius: 4px; padding: 10px 14px; max-width: 560px; }
        .mpk-me-bub { align-self: flex-end; background: color-mix(in srgb, var(--sky-accent, #4a7fe6) 86%, #0b1530); color: #fff; border-radius: 16px; border-bottom-right-radius: 4px; padding: 7px 13px; font-size: 13.5px; font-weight: 700; }
        /* 아래 한 줄 행동 막대 — 이전 · 단계 점 · 다음. 시선이 질문 → 선택지 → 다음으로 한 방향(아래)으로 흐르게 한다. */
        .mpk-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; }
        /* '다시 고르기'는 되돌아갈 유일한 길이라 흐린 글씨가 아니라 유리 알약으로 둔다. */
        .mpk-back { min-width: 72px; padding: 8px 16px; border: 1px solid rgba(255,255,255,.75); border-radius: 999px; background: rgba(255,255,255,.42); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); font: inherit; font-size: 13px; font-weight: 700; color: var(--sky-ink, ${INK}); opacity: 1; cursor: pointer; text-align: left; transition: opacity .15s ease, background .15s ease, transform .15s ease; }
        .mpk-back:hover { background: rgba(255,255,255,.8); transform: translateX(-2px); }
        .mpk-steps { display: flex; align-items: center; gap: 6px; }
        .mpk-step { width: 7px; height: 7px; border-radius: 999px; background: rgba(90,100,125,.3); transition: width .35s cubic-bezier(.3,1.4,.5,1), background .3s ease; }
        .mpk-step.on { width: 22px; background: var(--sky-accent); }
        @keyframes mpk-in-r { from { opacity: 0; transform: translateX(36px); } to { opacity: 1; transform: none; } }
        @keyframes mpk-in-l { from { opacity: 0; transform: translateX(-36px); } to { opacity: 1; transform: none; } }
        .mpk-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: .16em; color: color-mix(in srgb, var(--sky-ink, ${META}) 74%, transparent); }
        .mpk-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(19px, 2vw, 23px); font-weight: 800; letter-spacing: -0.02em; color: var(--sky-ink, ${INK}); word-break: keep-all; }
        .mpk-rt { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.1vw, 24px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; word-break: keep-all; }
        .mpk-rl { margin: 6px 0 0; font-size: 13px; line-height: 1.65; color: #4b5563; word-break: keep-all; }
        .mpk-mail { padding-left: 28px; border-left: 1px solid #eef1f6; }
        .mpk-ask-h { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; }
        .mpk-pv-btn { display: inline-flex; align-items: center; gap: 5px; padding: 4px 2px; border: none; background: none; font: inherit; font-size: 12.5px; font-weight: 700; color: #3d70de; cursor: pointer; }
        .mpk-pv-btn:hover { text-decoration: underline; text-underline-offset: 3px; }
        .mpk-pv-btn:disabled { color: #9ca3af; cursor: default; }
        @media (prefers-reduced-motion: reduce) { .mpk-back { transition: none; } }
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
          .mpk-mail { padding-left: 0; border-left: none; padding-top: 14px; border-top: 1px solid #eef1f6; }
          .mpk-ask-col { margin-top: 14px; }
        }
        @media (max-width: 560px) {
          .mpk-bar2-q { display: none; }
          .mpk-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
      `}</style>

      <style>{`
        .mpk-welcome { display:flex; justify-content:center; align-items:center; gap:16px; margin-bottom:10px; }
        .mpk-welcome h2 { font:800 clamp(21px,2.65vw,34px)/1.4 'Noto Serif KR',serif; color:var(--sky-ink,#17263a); letter-spacing:-.045em; word-break:keep-all; }
        .mpk .mpk-me-ask.is-flow { width:100%; max-width:680px; margin:0 auto; }
        .mpk .mpk-composer-hint { align-self:center; margin:0; font-weight:400; }
        .mpk-poll { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:12px 18px; margin:22px auto 0; color:var(--sky-ink,#23324a); font-size:14px; }
        .mpk-poll small { font-size:12px; opacity:.72; }
        .mpk-slots { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
        .mpk-slots button { padding:10px 18px; border:1px solid #24375530; border-radius:24px; background:#ffffff65; font-weight:600; cursor:pointer; }
        .mpk-slots button:hover,.mpk-slots button[aria-pressed=true] { background:#213956; color:white; }
        .mpk .mpk-clockwrap { margin:16px auto; width:100%; max-width:740px; }
        .mpk .mpk-thread:empty {display:none}
        .mpk .mpk-thread { width:100%; max-width:860px; margin:18px auto 0; }
        @media(max-width:600px){
          .mpk-welcome {gap:10px}
          .mpk-welcome img {max-width:58px!important}
          .mpk-welcome h2 {max-width:10em;text-wrap:balance}
          .mpk-slots {order:3;width:100%;gap:5px}
          .mpk-slots button {padding:10px 0;font-size:13px}
          .mpk-poll {gap:10px;font-size:13px}
          .mpk .mpk-lead { left: 8px; top: 7px; }
          .mpk .mpk-composer {padding:7px 8px 7px 14px;gap:6px;min-height:56px}
          .mpk .mpk-composer textarea::placeholder {font-size:13px}
        }
      `}</style>
      <div className="mpk-welcome">
        {askAs ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={askAs.image} alt="" style={{ height: 56, width: 56, borderRadius: '50%', objectFit: 'cover', objectPosition: 'center 18%' }} draggable={false} />
        ) : (
          <Mascot name={pickM ? SCENE_OF_MOMENT[pickM] : 'read'} height={80} />
        )}
        <h2 style={askAs ? { fontSize: 'clamp(17px, 2.4vw, 22px)' } : undefined}>{askAs ? askAs.greet : '오늘은 어떤 뉴스가 궁금하세요?'}</h2>
      </div>
      <AskBar as={askAs} lead={composerLead} flow voting={qStep < 2} voteQs={both ? voteQuery(both.m.id, both.g.id, dist) : undefined} />
      <div className="xv" data-folded={folded}>
        {folded ? (
          <button type="button" className="mpk-fold" onClick={toggleFold}>뉴스 습관 투표 펼치기</button>
        ) : (
          <>
            <button type="button" className="xv-fold" onClick={toggleFold}>접기</button>
            <div className="xv-view" style={viewH ? { height: viewH } : undefined}>
              <div className="xv-track" ref={trackRef} style={{ transform: `translateX(-${step * 100}%)` }}>
                <div className="xv-panel" aria-hidden={step !== 0}>
                  <p className="xv-q">뉴스는 주로 언제 보세요?{dist && <small> · {dist.total}명 참여</small>}</p>
                  <div className="xv-opts">
                    {MOMENTS.map((m) => (
                      <button key={m.id} type="button" className={`xv-opt${leaving === m.id ? ' is-leaving' : ''}`} data-off={leaving && leaving !== m.id ? '1' : undefined} tabIndex={step === 0 ? 0 : -1} disabled={!!leaving} onClick={() => chooseMoment(m.id)}>
                        <span className={`xv-sc xv-sc-${m.id}`} aria-hidden><i className="xv-bg" /><i className="xv-fg" /></span>
                        <span className="xv-pen"><span className="xv-pen-in"><Mascot name={`combo-${SCENE_OF_MOMENT[m.id] as 'walk' | 'lunch' | 'commute' | 'bed'}-text`} height={84} breathe={leaving !== m.id} /></span></span>
                        <span className="xv-lb">{m.short}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="xv-panel xv-panel-g" aria-hidden={step !== 1}>
                  <p className="xv-q">{curM ? `${curM.short}엔 무엇부터 눈에 들어와요?` : ' '}</p>
                  <div className="xv-opts">
                    {GLANCES.map((g) => (
                      <button key={g.id} type="button" className={`xv-opt${hopG === g.id ? ' is-hop' : ''}`} tabIndex={step === 1 ? 0 : -1} disabled={!!hopG} onClick={() => chooseGlance(g.id)}>
                        {/* 형태가 떠오르는 장면 배경 + 사물(2026-12-21). 펭귄은 1단계에만 둔다 — 단계마다 나오면 질린다는 피드백. */}
                        <span className={`xv-sc xv-sc-glance xv-g-${g.id}`} aria-hidden><i className="xv-bg" /><i className="xv-fg" /></span>
                        <span className="xv-pen xv-obj"><span className="xv-pen-in"><GlanceObject id={g.id} size={104} /></span></span>
                        <span className="xv-lb">{g.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {hasTone && (
                  <div className="xv-panel" aria-hidden={step !== 2}>
                    <p className="xv-q">어떤 말투가 편해요?<small> · 나에게 맞는 에디터를 찾아 드려요</small></p>
                    <div className="xt">
                      <div className="xt-list" role="listbox" aria-label="말투">
                        {tones!.map((t, i) => (
                          <button key={t.id} type="button" role="option" aria-selected={prevT === i} className={`xt-it${prevT === i ? ' is-on' : ''}`} tabIndex={step === 2 ? 0 : -1} onMouseEnter={() => setPrevT(i)} onFocus={() => setPrevT(i)} onClick={() => setPrevT(i)}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={t.pick.image} alt="" draggable={false} />
                            <span><b>{t.label}</b><small>{t.pick.nickname}</small></span>
                          </button>
                        ))}
                      </div>
                      <div className="xt-view" style={{ background: tones![prevT]?.bg }}>
                        {tones!.map((t, i) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={t.id} src={t.pick.image} alt="" draggable={false} className={prevT === i ? 'is-on' : ''} />
                        ))}
                        <i className="xt-shade" />
                        {tones![prevT]?.voice && (
                          <button type="button" className={`xt-voice${toneVoice === tones![prevT].id ? ' is-on' : ''}`} tabIndex={step === 2 ? 0 : -1} aria-label={toneVoice === tones![prevT].id ? '멈추기' : `${tones![prevT].pick.nickname} 목소리 듣기`} onClick={() => playVoice(tones![prevT])}>
                            {toneVoice === tones![prevT].id ? '■ 멈추기' : '▶ 목소리'}
                          </button>
                        )}
                        <p className="xt-say" key={prevT}><q>{tones![prevT]?.hint}</q><small>{tones![prevT]?.pick.nickname}</small></p>
                      </div>
                    </div>
                    <button type="button" className="xt-go" tabIndex={step === 2 ? 0 : -1} onClick={() => tones![prevT] && pickTone(tones![prevT])}>{josa(tones![prevT]?.pick.nickname ?? '', '로/으로')} 정하기 →</button>
                    <button type="button" className="xv-skip" tabIndex={step === 2 ? 0 : -1} onClick={() => pickTone('skip')}>말투는 나중에 →</button>
                  </div>
                )}
                <div className="xv-panel xv-result" aria-hidden={step !== nAns}>
                  {curM && curG && (() => {
                    const mine = dist?.shares.glance[curG.id];
                    const f = resolveFormat(curM, curG).formatIndex;
                    const tone = hasTone && pickT && pickT !== 'skip' ? tones!.find((t) => t.id === pickT) : undefined;
                    return (
                      <div className="xr">
                        <p className="xr-k">내 뉴스 습관 · {curM.short}</p>
                        <p className="xr-title">{resultTitle(curM, curG)}</p>
                        <p className="xr-sub">{dist ? `${dist.total}명 중 ${mine}%가 같은 형태를 골라요` : '응답을 모으는 중이에요'}</p>
                        {tone && (
                          <div className="xr-ed">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={tone.pick.image} alt="" draggable={false} />
                            <span><em>나에게 맞는 에디터</em><b>{tone.pick.nickname}</b><small>{tone.hook}</small></span>
                          </div>
                        )}
                        <div className="xr-acts">
                          {tone && <Link href={`/character-chat?v=char&e=${tone.pick.id}`} className="xr-go" tabIndex={step === nAns ? 0 : -1} onClick={() => trackEvent('home_result_editor', { editor: tone.pick.id })}>{tone.pick.nickname} 만나보기 →</Link>}
                          {formatHref && <Link href={formatHref(f)} className={tone ? 'xr-go2' : 'xr-go'} tabIndex={step === nAns ? 0 : -1} onClick={() => trackEvent('home_result_go', { format: f })}>오늘 1면을 {josa(FORMATS[f].name, '로/으로')} 열기{tone ? '' : ' →'}</Link>}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
            <ol className="xv-steps" style={{ gridTemplateColumns: `repeat(${nAns + 1}, 1fr)` }} aria-label="진행 단계">
              {(hasTone ? ['언제', '무엇부터', '말투', '결과'] : ['언제', '무엇부터', '결과']).map((label, i) => (
                <li key={label}>
                  <button type="button" className={`xv-st${step === i ? ' is-on' : ''}${i < step ? ' is-done' : ''}`} disabled={!reach[i] || !!leaving} aria-current={step === i ? 'step' : undefined} onClick={() => goTo(i)}>
                    <i /><span>{label}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="xv-bar">
              <button type="button" className="xv-arrow xv-prev" aria-label="이전 질문" disabled={step === 0 || !!leaving} onClick={goPrev}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
              <button type="button" className="xv-arrow xv-next" aria-label="다음 질문" disabled={!canNext} onClick={goNext}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
