'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GlanceArt } from './GlanceArt';
import { Mascot, mascotFor, SCENE_OF_MOMENT } from './Mascot';
import { MomentClock } from './MomentViews';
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
export interface AskAs { id: string; nickname: string; image: string; greet: string; chips: string[] }

// 대화 입력 — 범용 AI 서비스의 입력창처럼 큰 둥근 상자(여러 줄) + 추천 질문 칩. 보내면 /chat 에서 이어진다.
function AskBar({ flow, voting, voteQs, as, lead }: { /** 질문창 왼쪽에 놓을 캐릭터 선택 버튼(조립하는 쪽이 만든다). */ lead?: ReactNode; as?: AskAs; flow?: boolean; /** 투표를 아직 마치지 않은 상태 — 대화 입구를 한 걸음 뒤로 물리고 안내를 바꾼다. */ voting?: boolean; /** 투표를 마친 경우 대화 화면에 같이 넘길 결과(주소 조각). */ voteQs?: string }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const go = (q: string) => {
    const v = q.trim();
    if (!v) return;
    trackEvent('home_ask_submit', {});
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
      `}</style>
      <div className="mpk-ask-chips">
        {(as?.chips ?? ASK_CHIPS).map((c) => (
          <button key={c} type="button" className="mpk-ask-chip" onClick={() => go(c)}>
            <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden><path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z" fill="currentColor" /></svg>
            {c}
          </button>
        ))}
      </div>
      <div className="mpk-cwrap">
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
    </div>
  );
}

export function MomentPicker({ formatHref, askAs, composerLead }: { /** 질문창 왼쪽에 놓을 캐릭터 선택 버튼. */ composerLead?: ReactNode; /** 선택한 캐릭터 — 있으면 질문창과 인사가 그 캐릭터 기준이 된다. */ askAs?: AskAs; /** 형태 i(0~3)로 오늘의 1면을 여는 주소. 없으면 /start로 보낸다. */ formatHref?: (i: number) => string }) {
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
  const [clock, setClock] = useState(false);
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
          .mpk-me { margin-bottom: clamp(16px, 2.2vw, 24px); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px 24px; align-items: center; padding: 14px 0; border-top: 2px solid ${INK}; }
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
  const resetPicks = () => {
    setPickM(null);
    setPickG(null);
    trackEvent('home_vote_reset', {});
  };

  return (
    <section className="mpk" aria-label="뉴스 습관 투표" data-folded={folded}>
      <style>{`
        .mpk { margin-bottom: clamp(26px, 3.6vw, 38px); display: grid; grid-template-columns: minmax(0, 1fr); }
        .mpk-bar2 { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; padding: 8px 4px 8px 0; border-bottom: 1px solid ${HAIR}; font-size: 12.5px; color: color-mix(in srgb, var(--sky-ink, ${META}) 74%, transparent); }
        .mpk-bar2-t b { color: ${INK}; font-weight: 800; letter-spacing: .02em; }
        .mpk-bar2-q { color: #444; }
        .mpk[data-folded='true'] .mpk-bar2 { margin-bottom: 0; }
        .mpk-fold { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border: 1px solid #d5dbe6; border-radius: 999px; background: #fff; font: inherit; font-size: 12px; font-weight: 700; color: #4b5563; cursor: pointer; }
        .mpk-fold:hover { border-color: #b8c6e4; color: ${INK}; }
                .mpk-bar2-r { display: flex; align-items: center; gap: 8px; }
        .xv { width: min(760px, 100%); margin: 22px auto 0; justify-self: center; color: var(--sky-ink, ${INK}); }
        .xv-view { overflow: hidden; }
        .xv-track { display: flex; transition: transform .5s cubic-bezier(.65, 0, .25, 1); }
        .xv-panel { flex: 0 0 100%; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 4px 8px; transition: opacity .35s ease; }
        .xv-panel[aria-hidden='true'] { opacity: 0; pointer-events: none; }
        .xv-q { margin: 0; font-size: 15px; font-weight: 700; text-align: center; }
        .xv-q small { font-size: 12px; font-weight: 500; opacity: .7; }
        .xv-sub { margin: 0; font-size: 13px; opacity: .75; }
        .xv-result { justify-content: center; min-height: 84px; }
        .xv-opts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; width: 100%; max-width: 640px; }
        .xv .xv-opt { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 4px 10px; border: 0; border-radius: 18px; background: none; font: inherit; color: inherit; cursor: pointer; transition: transform .2s cubic-bezier(.2,.8,.2,1); outline: none; -webkit-tap-highlight-color: transparent; }
        .xv .xv-opt:hover { transform: translateY(-4px); }
        .xv .xv-opt:focus-visible { background: rgba(255,255,255,.4); }
        .xv-opt span { font-size: 13.5px; font-weight: 700; }
        .xv-bar { display: flex; justify-content: center; gap: 14px; margin-top: 6px; }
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
        .mpk-welcome { display:flex; justify-content:center; align-items:center; gap:16px; margin-bottom:16px; }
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
            <div className="xv-view">
              <div className="xv-track" style={{ transform: `translateX(-${(curG ? 2 : curM ? 1 : 0) * 100}%)` }}>
                <div className="xv-panel" aria-hidden={!!curM}>
                  <p className="xv-q">뉴스는 주로 언제 보세요?{dist && <small> · {dist.total}명 참여</small>}</p>
                  <div className="xv-opts">
                    {MOMENTS.map((m) => (
                      <button key={m.id} type="button" className="xv-opt" tabIndex={curM ? -1 : 0} onClick={() => pickMoment(m.id)}>
                        <Mascot name={SCENE_OF_MOMENT[m.id]} height={64} />
                        <span>{m.short}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="xv-panel" aria-hidden={!curM || !!curG}>
                  <p className="xv-q">{curM ? `${curM.short}엔 무엇부터 눈에 들어와요?` : ' '}</p>
                  <div className="xv-opts">
                    {GLANCES.map((g) => (
                      <button key={g.id} type="button" className="xv-opt" tabIndex={curM && !curG ? 0 : -1} onClick={() => { setPickG(g.id); trackEvent('home_glance_select', { glance: g.id }); }}>
                        <GlanceArt id={g.id} size={64} />
                        <span>{g.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="xv-panel xv-result" aria-hidden={!curG}>
                  {curM && curG && (
                    <>
                      <p className="xv-q"><b>{resultTitle(curM, curG)}</b></p>
                      <p className="xv-sub">{dist ? `응답 ${dist.total}명 중 ${dist.shares.glance[curG.id]}%가 같은 형태를 골라요` : '응답을 모으는 중이에요'}</p>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="xv-bar">
              {curM ? <button type="button" className="mpk-fold" onClick={resetPicks}>↺ 다시 고르기</button> : <button type="button" className="mpk-fold" aria-expanded={clock} onClick={() => setClock(!clock)}>{clock ? '시계 닫기' : '시계로 보기'}</button>}
              <button type="button" className="mpk-fold" onClick={toggleFold}>접기</button>
            </div>
            {clock && !curM && <div className="mpk-clockwrap"><MomentClock pickM={pickM} onPick={pickMoment} dist={dist} compact /></div>}
          </>
        )}
      </div>
    </section>
  );
}
